import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, Check, AlertCircle } from 'lucide-react';
import { classNames } from '../../utils/formatters';
import { Button } from '../common/Button';

export function PdfDropzone({
  onFileSelect,
  onLoadSample,
  dataMode,
  uploading,
  progress,
  selectedFile,
  error,
}) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const validateAndEmit = (file) => {
    if (!file) return;
    onFileSelect(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    validateAndEmit(file);
  };

  const dropState = error
    ? 'error'
    : uploading
    ? 'uploading'
    : dragging
    ? 'dragging'
    : 'idle';

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={classNames(
          'flex min-h-[260px] flex-col items-center justify-center rounded-md border border-dashed px-6 py-12 text-center transition-colors duration-150',
          dropState === 'dragging'
            ? 'border-accent bg-accent-soft/50'
            : dropState === 'error'
            ? 'border-status-hold bg-status-hold-bg/40'
            : dropState === 'uploading'
            ? 'border-rule-strong bg-paper-warm/70'
            : 'border-rule-strong bg-paper-card hover:border-ink-muted'
        )}
      >
        <UploadCloud
          className={classNames(
            'h-6 w-6',
            dropState === 'dragging'
              ? 'text-accent'
              : dropState === 'error'
              ? 'text-status-hold'
              : 'text-ink-subtle'
          )}
          strokeWidth={1.5}
        />

        <h3 className="mt-4 font-display text-xl font-medium text-ink">
          {dropState === 'dragging'
            ? 'Release PDF to begin extraction'
            : dropState === 'uploading'
            ? 'Extracting invoice structure...'
            : 'Drop a supplier invoice PDF here'}
        </h3>

        <p className="mt-1.5 max-w-md text-[13px] text-ink-muted">
          {dataMode === 'live' ? (
            <>
              Submits directly to{' '}
              <code className="font-mono text-xs text-ink">POST /api/invoices/upload</code> for
              PyMuPDF extraction, PO matching, and risk scoring.
            </>
          ) : (
            <>
              In Demo mode, dropping any PDF or loading the sample CloudMatrix invoice runs a local
              preview without calling FastAPI or Groq.
            </>
          )}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => validateAndEmit(e.target.files?.[0])}
          />
          <Button
            variant="primary"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            Browse PDF Files
          </Button>
          {dataMode === 'demo' && onLoadSample && (
            <Button
              variant="secondary"
              disabled={uploading}
              onClick={onLoadSample}
            >
              Load Sample CloudMatrix PDF
            </Button>
          )}
        </div>

        <p className="mt-5 font-mono text-[11px] text-ink-subtle">
          PDF (.pdf) · Up to 25 MB · Multi-page supported
        </p>
      </div>

      {/* Upload / Extraction Progress Strip */}
      {selectedFile && (
        <div className="border-y border-rule py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-ink-subtle" strokeWidth={1.5} />
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-ink">
                  {selectedFile.name}
                </p>
                <p className="font-mono text-[11px] tabular-nums text-ink-subtle">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            </div>

            <div className="shrink-0 font-mono text-xs tabular-nums">
              {uploading ? (
                <span className="text-accent">{progress}%</span>
              ) : error ? (
                <span className="inline-flex items-center gap-1 text-status-hold">
                  <AlertCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Failed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-status-approve">
                  <Check className="h-3.5 w-3.5" strokeWidth={1.5} />
                  Extracted
                </span>
              )}
            </div>
          </div>

          {uploading && (
            <div className="mt-3">
              <div className="h-1 w-full overflow-hidden bg-paper-warm">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-accent transition-all duration-150"
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-muted">
                {progress < 45
                  ? 'Uploading PDF document...'
                  : progress < 85
                  ? dataMode === 'demo'
                    ? 'Simulating invoice field extraction...'
                    : 'Parsing invoice header, line items & PO reference...'
                  : 'Preparing extracted preview...'}
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="border-l-2 border-l-status-hold bg-status-hold-bg/60 px-3.5 py-2.5 text-[13px] text-status-hold">
          {error}
        </div>
      )}
    </div>
  );
}
