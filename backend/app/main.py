"""FastAPI application entry point, CORS setup, and centralized exception handlers."""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError

from app.config import get_settings
from app.database import init_db
from app.dependencies import require_api_key
from app.routers import agent, exceptions, health, invoices, vendors
from app.utils.exceptions import PayWiseError
from app.utils.logger import get_logger, setup_logging

settings = get_settings()
setup_logging(settings.log_level)
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize application resources and enforce security config on startup."""
    current_settings = get_settings()
    api_key = (current_settings.paywise_api_key or "").strip()
    if current_settings.app_env.lower() == "production" and not api_key:
        raise RuntimeError(
            "PAYWISE_API_KEY must be set when APP_ENV=production."
        )
    if not api_key:
        logger.warning("PAYWISE_API_KEY is empty; API authentication is disabled.")

    if current_settings.app_env.lower() in {"development", "test"}:
        init_db()
    current_settings.resolved_upload_dir.mkdir(parents=True, exist_ok=True)
    logger.info("PayWise AI Backend initialized")
    yield


app = FastAPI(
    title=settings.app_name,
    description="Intelligent Accounts Payable Exception Management Backend",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key", "Authorization", "Accept", "Origin", "X-Requested-With"],
)


@app.exception_handler(PayWiseError)
async def paywise_error_handler(_request: Request, exc: PayWiseError) -> JSONResponse:
    """Handle domain exceptions with structured error payloads without leaking internals."""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": exc.error_code,
            "detail": exc.message,
            "details": exc.details,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
    """Handle Pydantic/FastAPI request validation failures cleanly."""
    return JSONResponse(
        status_code=422,
        content={
            "error": "VALIDATION_ERROR",
            "detail": "Request validation failed",
            "details": exc.errors(),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException) -> JSONResponse:
    """Normalize HTTPException responses."""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": "HTTP_ERROR",
            "detail": exc.detail,
        },
    )


@app.exception_handler(SQLAlchemyError)
async def sqlalchemy_error_handler(_request: Request, exc: SQLAlchemyError) -> JSONResponse:
    """Prevent raw database stack traces or SQL details from leaking to clients."""
    logger.error("Database operation failed: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={
            "error": "DATABASE_ERROR",
            "detail": "A database error occurred while processing the request.",
        },
    )


@app.exception_handler(Exception)
async def generic_error_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Catch-all handler avoiding exposure of internal paths or stack traces."""
    logger.exception("Unhandled error: %s", type(exc).__name__)
    return JSONResponse(
        status_code=500,
        content={
            "error": "INTERNAL_SERVER_ERROR",
            "detail": "An unexpected internal error occurred.",
        },
    )


api_auth = [Depends(require_api_key)]

app.include_router(health.router)
app.include_router(invoices.router, dependencies=api_auth)
app.include_router(exceptions.router, dependencies=api_auth)
app.include_router(vendors.router, dependencies=api_auth)
app.include_router(agent.router, dependencies=api_auth)
