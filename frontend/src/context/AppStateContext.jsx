import React, { createContext, useContext, useState, useMemo, useCallback } from 'react';
import { DEMO_INVOICES } from '../data/invoices';
import { DEMO_REVIEWS } from '../data/reviews';
import { DEMO_VENDORS } from '../data/vendors';
import { DEMO_NOTIFICATIONS, DEMO_RECENT_AI_ACTIVITY } from '../data/dashboard';
import {
  getStoredApiBaseUrl,
  setStoredApiBaseUrl,
  getStoredApiKey,
  setStoredApiKey,
} from '../services/apiClient';
import { resolveException } from '../services/paywiseApi';

const AppStateContext = createContext(null);

export function AppStateProvider({ children }) {
  // 'demo' = illustrative frontend demo data; 'live' = FastAPI backend
  const [dataMode, setDataMode] = useState('demo');
  const [apiBaseUrl, setApiBaseUrlState] = useState(getStoredApiBaseUrl);
  const [apiKey, setApiKeyState] = useState(getStoredApiKey);

  const [invoices, setInvoices] = useState(DEMO_INVOICES);
  const [reviews, setReviews] = useState(DEMO_REVIEWS);
  const [vendors] = useState(DEMO_VENDORS);
  const [notifications, setNotifications] = useState(DEMO_NOTIFICATIONS);
  const [aiActivity, setAiActivity] = useState(DEMO_RECENT_AI_ACTIVITY);

  // Local reviewer resolution audit trail (clearly marked as simulated when in Demo Mode)
  const [resolutionLogs, setResolutionLogs] = useState([]);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, tone = 'info') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4500);
  }, []);

  const updateApiBaseUrl = useCallback((nextUrl) => {
    setApiBaseUrlState(nextUrl);
    setStoredApiBaseUrl(nextUrl);
  }, []);

  const updateApiKey = useCallback((nextKey) => {
    setApiKeyState(nextKey);
    setStoredApiKey(nextKey);
  }, []);

  const markNotificationRead = useCallback((notifId) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, unread: false } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  }, []);

  const addDemoUploadedInvoice = useCallback((newInvoice, demoAnalysis) => {
    setInvoices((prev) => [newInvoice, ...prev]);
    if (demoAnalysis) {
      setReviews((prev) => ({
        ...prev,
        [newInvoice.id]: demoAnalysis,
      }));
    }
    setAiActivity((prev) => [
      {
        id: `act-${Date.now()}`,
        timestamp: new Date().toISOString(),
        invoiceId: newInvoice.id,
        invoiceNumber: newInvoice.invoiceNumber,
        vendor: newInvoice.vendorName,
        action: `Preview Ready (${newInvoice.status})`,
        detail:
          dataMode === 'live'
            ? 'Uploaded to backend extraction pipeline.'
            : 'Illustrative demo preview generated in browser (not sent to backend/Groq).',
        type: 'info',
      },
      ...prev,
    ]);
  }, [dataMode]);

  const submitReviewerResolution = useCallback(
    async (invoice, resolutionPayload) => {
      const exceptionId = invoice.exceptionId || invoice.id;
      const response = await resolveException(exceptionId, resolutionPayload, dataMode);

      const statusMap = {
        approved: 'APPROVED',
        rejected: 'REJECTED',
        needs_more_information: 'NEEDS_REVIEW',
      };

      const nextStatus = statusMap[resolutionPayload.decision] || 'NEEDS_REVIEW';

      setInvoices((prev) =>
        prev.map((inv) =>
          inv.id === invoice.id
            ? {
                ...inv,
                status: nextStatus,
                lastResolution: {
                  ...resolutionPayload,
                  resolvedAt: new Date().toISOString(),
                  simulatedOnly: dataMode === 'demo',
                },
              }
            : inv
        )
      );

      setResolutionLogs((prev) => [
        {
          id: `res-${Date.now()}`,
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          vendorName: invoice.vendorName,
          exceptionId,
          ...resolutionPayload,
          mode: dataMode,
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);

      setAiActivity((prev) => [
        {
          id: `act-${Date.now()}`,
          timestamp: new Date().toISOString(),
          invoiceId: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          vendor: invoice.vendorName,
          action:
            dataMode === 'live'
              ? `Resolved (${nextStatus})`
              : `Demo Decision Recorded (${nextStatus})`,
          detail:
            dataMode === 'live'
              ? `Submitted to POST /api/exceptions/${exceptionId}/resolve.`
              : `UI demo state updated locally. Prepared payload for POST /api/exceptions/${exceptionId}/resolve (not persisted to Hindsight).`,
          type: nextStatus === 'APPROVED' ? 'success' : nextStatus === 'REJECTED' ? 'critical' : 'warning',
        },
        ...prev,
      ]);

      showToast(
        dataMode === 'live'
          ? `Decision submitted for ${invoice.invoiceNumber} to backend API.`
          : `Demo state updated for ${invoice.invoiceNumber}. Live Hindsight storage requires backend mode.`,
        nextStatus === 'APPROVED' ? 'success' : 'info'
      );

      return response;
    },
    [dataMode, showToast]
  );

  const metrics = useMemo(() => {
    const totalInvoices = invoices.length;
    const pendingApprovals = invoices.filter((i) =>
      ['NEEDS_REVIEW', 'HOLD', 'APPROVE'].includes(i.status)
    ).length;
    const flaggedInvoices = invoices.filter((i) =>
      ['NEEDS_REVIEW', 'HOLD'].includes(i.status)
    ).length;
    const totalPayables = invoices
      .filter((i) => i.status !== 'REJECTED')
      .reduce((sum, i) => sum + (Number(i.amount) || 0), 0);

    return {
      totalInvoices,
      pendingApprovals,
      flaggedInvoices,
      totalPayables,
    };
  }, [invoices]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const value = {
    dataMode,
    setDataMode,
    apiBaseUrl,
    updateApiBaseUrl,
    apiKey,
    updateApiKey,
    invoices,
    setInvoices,
    reviews,
    setReviews,
    vendors,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    aiActivity,
    resolutionLogs,
    metrics,
    toast,
    showToast,
    addDemoUploadedInvoice,
    submitReviewerResolution,
  };

  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppStateProvider');
  }
  return ctx;
}
