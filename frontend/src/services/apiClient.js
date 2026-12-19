/**
 * Centralized API Client for PayWise AI FastAPI Backend.
 * Strictly separates Demo Mode (illustrative local data) from Live Backend Mode.
 */

const DEFAULT_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export const API_ENDPOINTS = {
  UPLOAD_INVOICE: '/api/invoices/upload',
  LIST_INVOICES: '/api/invoices',
  GET_INVOICE: (id) => `/api/invoices/${encodeURIComponent(id)}`,
  LIST_EXCEPTIONS: '/api/exceptions',
  GET_EXCEPTION: (id) => `/api/exceptions/${encodeURIComponent(id)}`,
  ANALYZE_INVOICE: '/api/agent/analyze',
  RESOLVE_EXCEPTION: (id) => `/api/exceptions/${encodeURIComponent(id)}/resolve`,
  GET_VENDOR_HISTORY: (id) => `/api/vendors/${encodeURIComponent(id)}/history`,
};

export function getStoredApiBaseUrl() {
  try {
    return localStorage.getItem('paywise_api_base_url') || DEFAULT_BASE_URL;
  } catch {
    return DEFAULT_BASE_URL;
  }
}

export function setStoredApiBaseUrl(url) {
  try {
    localStorage.setItem('paywise_api_base_url', url.replace(/\/+$/, ''));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

// Note: Browser-held API keys stored in localStorage are NOT truly secret
// (any user or script running in the page context can inspect them). Real
// multi-user production deployments should use proper user authentication (OAuth2/OIDC).
export function getStoredApiKey() {
  try {
    return localStorage.getItem('paywise_api_key') || '';
  } catch {
    return '';
  }
}

export function setStoredApiKey(apiKey) {
  try {
    const trimmed = (apiKey || '').trim();
    if (trimmed) {
      localStorage.setItem('paywise_api_key', trimmed);
    } else {
      localStorage.removeItem('paywise_api_key');
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export async function apiRequest(path, options = {}) {
  const baseUrl = getStoredApiBaseUrl().replace(/\/+$/, '');
  const url = `${baseUrl}${path}`;
  const apiKey = getStoredApiKey().trim();

  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = `Request failed (${response.status})`;
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch {
      // Fallback to status text
    }
    throw new Error(errorDetail);
  }

  return response.json();
}
