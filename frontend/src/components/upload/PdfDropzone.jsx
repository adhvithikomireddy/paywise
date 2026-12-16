import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, CheckCircle2, AlertCircle, Play } from 'lucide-react';
import { classNames } from '../../utils/formatters';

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

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white p-6 shadow-card">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={classNames(
          'flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-10 text-center transition-colors',
          dragging
            ? 'border-emerald-600 bg-emerald-50/50'
            : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
        )}
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm">
          <UploadCloud className="h-5 w-5 text-emerald-700" />
        </div>

        <h3 className="mt-4 text-sm font-semibold text-slate-900">
          Drop supplier invoice PDF here
        </h3>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          {dataMode === 'live' ? (
            <>
              Files are submitted to{' '}
              <code className="font-mono text-slate-700">POST /api/invoices/upload</code> to
              extract vendor, line items, PO reference, and remittance details.
            </>
          ) : (
            <>
              In Demo Mode, uploading any PDF or loading the sample CloudMatrix invoice simulates
              backend extraction locally without calling Groq or Hindsight.
            </>
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(e) => validateAndEmit(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            Browse PDF Files
          </button>
          {dataMode === 'demo' && onLoadSample && (
            <button
              type="button"
              disabled={uploading}
              onClick={onLoadSample}
              className="inline-flex items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-medium text-blue-800 hover:bg-blue-100 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Load Sample CloudMatrix Invoice (Demo)
            </button>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
          <span>Supported: PDF (.pdf)</span>
          <span>·</span>
          <span>Max size: 25 MB</span>
          <span>·</span>
          <span>Multi-page invoices supported</span>
        </div>
      </div>

      {/* Selected file & progress bar */}
      {selectedFile && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0 text-blue-600" />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-900">{selectedFile.name}</p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {(selectedFile.size / 1024).toFixed(1)} KB · PDF Document
                </p>
              </div>
            </div>
            <div className="shrink-0 text-xs font-medium">
              {uploading ? (
                <span className="text-blue-700 tabular-nums">{progress}%</span>
              ) : error ? (
                <span className="inline-flex items-center gap-1 text-red-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Failed
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Extracted
                </span>
              )}
            </div>
          </div>

          {uploading && (
            <div className="mt-3">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  style={{ width: `${progress}%` }}
                  className="h-full bg-emerald-600 transition-all duration-200"
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                {progress < 45
                  ? 'Uploading PDF document...'
                  : progress < 85
                  ? dataMode === 'demo'
                    ? 'Simulating invoice extraction preview (Demo Mode)...'
                    : 'Extracting invoice header, line items & PO reference...'
                  : 'Preparing extracted invoice preview...'}
              </p>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}
    </div>
  );
}
