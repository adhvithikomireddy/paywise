import React, { useState } from 'react';
import { Server, Database, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { API_ENDPOINTS, apiRequest } from '../services/apiClient';
import { classNames } from '../utils/formatters';

export function SettingsPage() {
  const { dataMode, setDataMode, apiBaseUrl, updateApiBaseUrl, showToast } = useAppState();

  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [autoSelectFlagged, setAutoSelectFlagged] = useState(true);

  const handleSaveUrl = (e) => {
    e.preventDefault();
    updateApiBaseUrl(urlInput);
    showToast('FastAPI base URL saved.', 'success');
  };

  const handleTestConnection = async () => {
    updateApiBaseUrl(urlInput);
    setTesting(true);
    setTestResult(null);
    try {
      await apiRequest(API_ENDPOINTS.LIST_INVOICES);
      setTestResult({ ok: true, message: 'Connected successfully to GET /api/invoices.' });
      showToast('Backend connection verified.', 'success');
    } catch (err) {
      setTestResult({
        ok: false,
        message: err.message || 'Could not reach backend. Verify FastAPI server & CORS.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Configure Demo vs. Live FastAPI backend connectivity and finance reviewer preferences."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Data Environment Mode */}
        <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Data Source Mode</h2>
          <p className="mt-1 text-xs text-slate-500">
            Explicitly switch between illustrative frontend demo data and your team&apos;s live Python FastAPI backend.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setDataMode('demo')}
              className={classNames(
                'flex flex-col items-start rounded-md border p-4 text-left transition-colors',
                dataMode === 'demo'
                  ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                  : 'border-slate-200 hover:bg-slate-50'
              )}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Database className="h-4 w-4 text-blue-600" />
                Demo Mode (Illustrative)
              </div>
              <p className="mt-1.5 text-[11px] opacity-80">
                Uses local sample datasets in <code className="font-mono">src/data/</code>. Does not call Groq or persist to Hindsight.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setDataMode('live')}
              className={classNames(
                'flex flex-col items-start rounded-md border p-4 text-left transition-colors',
                dataMode === 'live'
                  ? 'border-emerald-600 bg-emerald-50/70 text-emerald-950'
                  : 'border-slate-200 hover:bg-slate-50'
              )}
            >
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Server className="h-4 w-4 text-emerald-600" />
                Live FastAPI Mode
              </div>
              <p className="mt-1.5 text-[11px] opacity-80">
                Connects to Python FastAPI, SQLite, Groq agent analysis, and Hindsight memory endpoints.
              </p>
            </button>
          </div>
        </div>

        {/* FastAPI Base URL */}
        <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Backend API Endpoint</h2>
          <p className="mt-1 text-xs text-slate-500">
            Base URL for your Python FastAPI server (defaults to <code className="font-mono">http://localhost:8000</code>).
          </p>

          <form onSubmit={handleSaveUrl} className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                FastAPI Base URL
              </label>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="http://localhost:8000"
                className="w-full rounded-md border border-slate-200 px-3 py-2 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="rounded-md bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                Save URL
              </button>
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testing}
                className="rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {testing ? 'Testing...' : 'Test GET /api/invoices'}
              </button>
            </div>

            {testResult && (
              <div
                className={classNames(
                  'flex items-center gap-2 rounded-md border px-3 py-2 text-xs',
                  testResult.ok
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                )}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </form>
        </div>

        {/* Reviewer Preferences */}
        <div className="rounded-lg border border-slate-200/90 bg-white p-5 shadow-card lg:col-span-2">
          <h2 className="text-sm font-semibold text-slate-900">Reviewer Workflow Preferences</h2>
          <div className="mt-4 divide-y divide-slate-100 text-xs">
            <label className="flex cursor-pointer items-center justify-between py-3">
              <div>
                <p className="font-medium text-slate-900">Highlight CRITICAL HOLD notifications</p>
                <p className="text-slate-500">
                  Surface high-priority alerts in the header notification popover for bank changes and duplicates.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailAlerts}
                onChange={(e) => setEmailAlerts(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between py-3">
              <div>
                <p className="font-medium text-slate-900">Default AI Review to highest-priority flagged invoice</p>
                <p className="text-slate-500">
                  When opening AI Review directly, load the first invoice marked NEEDS_REVIEW or HOLD.
                </p>
              </div>
              <input
                type="checkbox"
                checked={autoSelectFlagged}
                onChange={(e) => setAutoSelectFlagged(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
