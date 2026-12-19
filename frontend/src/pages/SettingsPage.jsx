import React, { useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { useAppState } from '../context/AppStateContext';
import { PageHeader } from '../components/layout/PageHeader';
import { SectionHeading } from '../components/common/SectionHeading';
import { Button } from '../components/common/Button';
import { API_ENDPOINTS, apiRequest } from '../services/apiClient';
import { classNames } from '../utils/formatters';

export function SettingsPage() {
  const {
    dataMode,
    setDataMode,
    apiBaseUrl,
    updateApiBaseUrl,
    apiKey,
    updateApiKey,
    showToast,
  } = useAppState();

  const [urlInput, setUrlInput] = useState(apiBaseUrl);
  const [apiKeyInput, setApiKeyInput] = useState(apiKey);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [autoSelectFlagged, setAutoSelectFlagged] = useState(true);

  const handleSaveUrl = (e) => {
    e.preventDefault();
    updateApiBaseUrl(urlInput);
    updateApiKey(apiKeyInput);
    showToast('Backend connection settings saved.', 'success');
  };

  const handleTestConnection = async () => {
    updateApiBaseUrl(urlInput);
    updateApiKey(apiKeyInput);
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
    <div className="max-w-2xl space-y-10">
      <PageHeader
        title="Settings"
        subtitle="Switch between local demo datasets and your live Python FastAPI backend."
      />

      {/* 1. Data Source Mode */}
      <section aria-label="Data source mode" className="border-t border-rule pt-6">
        <SectionHeading
          title="Data source"
          subtitle="Choose whether the ledger reads local sample fixtures or live FastAPI endpoints."
        />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setDataMode('demo')}
            className={classNames(
              'flex flex-col items-start rounded-md border p-4 text-left transition-colors duration-150',
              dataMode === 'demo'
                ? 'border-accent bg-accent-soft/50 text-ink'
                : 'border-rule bg-paper-card text-ink-muted hover:border-rule-strong hover:text-ink'
            )}
          >
            <span className="text-[13.5px] font-semibold text-ink">
              Demo Mode (Illustrative)
            </span>
            <span className="mt-1 text-xs leading-relaxed text-ink-muted">
              Uses local fixtures in <code className="font-mono">src/data/</code>. Does not call Groq or persist to Hindsight.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDataMode('live')}
            className={classNames(
              'flex flex-col items-start rounded-md border p-4 text-left transition-colors duration-150',
              dataMode === 'live'
                ? 'border-accent bg-accent-soft/50 text-ink'
                : 'border-rule bg-paper-card text-ink-muted hover:border-rule-strong hover:text-ink'
            )}
          >
            <span className="text-[13.5px] font-semibold text-ink">
              Live FastAPI Mode
            </span>
            <span className="mt-1 text-xs leading-relaxed text-ink-muted">
              Connects to FastAPI, SQLite, Groq analysis, and Hindsight memory retention.
            </span>
          </button>
        </div>
      </section>

      {/* 2. FastAPI Base URL */}
      <section aria-label="Backend API endpoint" className="border-t border-rule pt-6">
        <SectionHeading
          title="Backend API endpoint"
          subtitle="Base URL for your Python FastAPI server (default: http://localhost:8000)."
        />

        <form onSubmit={handleSaveUrl} className="mt-4 space-y-3">
          <div>
            <label htmlFor="api-base-url" className="mb-1 block text-xs font-medium text-ink">
              FastAPI Base URL
            </label>
            <input
              id="api-base-url"
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="http://localhost:8000"
              className="w-full rounded-sm border border-rule-strong bg-paper-card px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="api-key" className="mb-1 block text-xs font-medium text-ink">
              API Key <span className="font-normal text-ink-muted">(optional, sent as X-API-Key)</span>
            </label>
            <input
              id="api-key"
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="Leave empty if backend auth is disabled"
              autoComplete="off"
              className="w-full rounded-sm border border-rule-strong bg-paper-card px-3 py-2 font-mono text-xs text-ink focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">
              Browser-held API keys stored in <code className="font-mono">localStorage</code> are not truly secret. Production multi-user deployments should use proper user login (OAuth2/OIDC).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary">
              Save settings
            </Button>
            <Button
              variant="secondary"
              onClick={handleTestConnection}
              disabled={testing}
            >
              {testing ? 'Testing...' : 'Test GET /api/invoices'}
            </Button>
          </div>

          {testResult && (
            <div
              className={classNames(
                'flex items-center gap-2 border-l-2 px-3 py-2 text-xs',
                testResult.ok
                  ? 'border-l-status-approve bg-status-approve-bg/60 text-status-approve'
                  : 'border-l-status-hold bg-status-hold-bg/60 text-status-hold'
              )}
            >
              {testResult.ok ? (
                <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </form>
      </section>

      {/* 3. Reviewer Workflow Preferences */}
      <section aria-label="Reviewer preferences" className="border-t border-rule pt-6">
        <SectionHeading title="Reviewer preferences" />

        <div className="mt-4 divide-y divide-rule border-y border-rule text-[13px]">
          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
            <div>
              <p className="font-medium text-ink">Highlight critical hold alerts</p>
              <p className="text-xs text-ink-muted">
                Surface urgent alerts in the top bar for remittance bank changes and duplicate invoices.
              </p>
            </div>
            <input
              type="checkbox"
              checked={emailAlerts}
              onChange={(e) => setEmailAlerts(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 py-3.5">
            <div>
              <p className="font-medium text-ink">
                Open AI Review on the highest-priority flagged invoice
              </p>
              <p className="text-xs text-ink-muted">
                Load the first invoice marked NEEDS_REVIEW or HOLD when navigating directly to AI Review.
              </p>
            </div>
            <input
              type="checkbox"
              checked={autoSelectFlagged}
              onChange={(e) => setAutoSelectFlagged(e.target.checked)}
              className="h-4 w-4 accent-accent"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
