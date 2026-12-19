import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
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
import { fetchInvoices, fetchExceptions, resolveException } from '../services/paywiseApi';

const AppStateContext = createContext(null);

const FLAGGED_INVOICE_STATUSES = ['NEEDS_REVIEW', 'HOLD', 'NEEDS_MORE_INFORMATION'];
const OPEN_EXCEPTION_STATUSES = ['OPEN', 'UNDER_REVIEW', 'NEEDS_MORE_INFORMATION', 'HOLD', 'NEEDS_REVIEW'];

function deriveLiveVendors(liveInvoices) {
  const map = new Map();
  for (const inv of liveInvoices) {
    const id = inv.vendorId || inv.vendorCode || inv.vendorName;
    if (!id) continue;
    if (!map.has(id)) {
      map.set(id, {
        id,
        name: inv.vendorName || id,
        code: inv.vendorCode || '—',
        category: inv.department || 'Supplier',
        location: 'Live Backend',
        primaryContact: inv.submittedBy || '—',
        paymentTerms: inv.paymentTerms || '—',
        bankLast4: inv.expectedBankLast4 || inv.bankLast4 || '—',
        status: 'ACTIVE',
        riskTier: 'LOW',
        ytdSpend: 0,
        previousIssuesCount: 0,
        invoiceCount: 0,
        approvedCount: 0,
        onTimePaymentRate: 100,
        avgApprovalDays: '—',
        recentNotes: 'Aggregated from live backend invoices. Select a vendor to load full history.',
        memoryIssues: [],
        history: [],
      });
    }
    const v = map.get(id);
    v.invoiceCount += 1;
    if (inv.status !== 'REJECTED') {
      v.ytdSpend += Number(inv.amount) || 0;
    }
    if (inv.exceptionId || FLAGGED_INVOICE_STATUSES.includes(inv.status) || inv.status === 'REJECTED') {
      v.previousIssuesCount += 1;
    }
    if (['APPROVED', 'MATCHED'].includes(inv.status)) {
      v.approvedCount += 1;
    }
    const score = Number(inv.riskScore) || 0;
    if (score >= 70) {
      v.riskTier = 'HIGH';
      v.status = 'HOLD_ALERT';
    } else if (score > 30 && v.riskTier !== 'HIGH') {
      v.riskTier = 'MEDIUM';
      v.status = 'WATCHLIST';
    }
  }
  return Array.from(map.values())
    .map((v) => ({
      ...v,
      onTimePaymentRate:
        v.invoiceCount > 0 ? Math.round((v.approvedCount / v.invoiceCount) * 100) : 100,
    }))
    .sort((a, b) => b.ytdSpend - a.ytdSpend);
}

export function AppStateProvider({ children }) {
  // 'demo' = illustrative frontend demo data; 'live' = FastAPI backend
  const [dataMode, setDataMode] = useState('demo');
  const [apiBaseUrl, setApiBaseUrlState] = useState(getStoredApiBaseUrl);
  const [apiKey, setApiKeyState] = useState(getStoredApiKey);

  const [demoInvoices, setDemoInvoices] = useState(DEMO_INVOICES);
  const [liveInvoices, setLiveInvoices] = useState([]);
  const [liveExceptions, setLiveExceptions] = useState([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveError, setLiveError] = useState(null);

  const [reviews, setReviews] = useState(DEMO_REVIEWS);
  const [demoNotifications, setDemoNotifications] = useState(DEMO_NOTIFICATIONS);
  const [readLiveNotifIds, setReadLiveNotifIds] = useState(() => new Set());
  const [demoAiActivity, setDemoAiActivity] = useState(DEMO_RECENT_AI_ACTIVITY);
  const [liveAiActivity, setLiveAiActivity] = useState([]);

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

  const refreshLiveData = useCallback(async () => {
    setLiveLoading(true);
    setLiveError(null);
    try {
      const [invRes, excRes] = await Promise.all([
        fetchInvoices('live'),
        fetchExceptions('live'),
      ]);
      setLiveInvoices(invRes.items || []);
      setLiveExceptions(excRes.items || []);
    } catch (err) {
      setLiveError(err.message || 'Unable to connect to FastAPI backend.');
    } finally {
      setLiveLoading(false);
    }
  }, []);

  useEffect(() => {
    if (dataMode === 'live') {
      refreshLiveData();
    } else {
      setLiveError(null);
    }
  }, [dataMode, apiBaseUrl, apiKey, refreshLiveData]);

  const invoices = dataMode === 'live' ? liveInvoices : demoInvoices;
  const setInvoices = dataMode === 'live' ? setLiveInvoices : setDemoInvoices;

  const vendors = useMemo(
    () => (dataMode === 'live' ? deriveLiveVendors(liveInvoices) : DEMO_VENDORS),
    [dataMode, liveInvoices]
  );

  const liveNotifications = useMemo(
    () =>
      liveExceptions
        .filter((exc) => OPEN_EXCEPTION_STATUSES.includes(String(exc.status || '').toUpperCase()))
        .slice(0, 10)
        .map((exc) => ({
          id: exc.id,
          title: `${exc.invoiceNumber || exc.invoiceId} · ${exc.exceptionCategory || 'Exception'}`,
          message: exc.exceptionSummary || 'Open exception awaiting reviewer sign-off.',
          time: exc.createdAt || '',
          invoiceId: exc.invoiceId,
          unread: !readLiveNotifIds.has(exc.id),
        })),
    [liveExceptions, readLiveNotifIds]
  );

  const notifications = dataMode === 'live' ? liveNotifications : demoNotifications;
  const aiActivity = dataMode === 'live' ? liveAiActivity : demoAiActivity;

  const updateApiBaseUrl = useCallback((nextUrl) => {
    setApiBaseUrlState(nextUrl);
    setStoredApiBaseUrl(nextUrl);
  }, []);

  const updateApiKey = useCallback((nextKey) => {
    setApiKeyState(nextKey);
    setStoredApiKey(nextKey);
  }, []);

  const markNotificationRead = useCallback(
    (notifId) => {
      if (dataMode === 'live') {
        setReadLiveNotifIds((prev) => {
          const next = new Set(prev);
          next.add(notifId);
          return next;
        });
      } else {
        setDemoNotifications((prev) =>
          prev.map((n) => (n.id === notifId ? { ...n, unread: false } : n))
        );
      }
    },
    [dataMode]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (dataMode === 'live') {
      setReadLiveNotifIds(new Set(liveNotifications.map((n) => n.id)));
    } else {
      setDemoNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    }
  }, [dataMode, liveNotifications]);

  const addDemoUploadedInvoice = useCallback(
    (newInvoice, demoAnalysis) => {
      if (dataMode === 'live') {
        setLiveInvoices((prev) => [newInvoice, ...prev]);
        setLiveAiActivity((prev) => [
          {
            id: `act-${Date.now()}`,
            timestamp: new Date().toISOString(),
            invoiceId: newInvoice.id,
            invoiceNumber: newInvoice.invoiceNumber,
            vendor: newInvoice.vendorName,
            action: `Uploaded (${newInvoice.status})`,
            detail: 'Uploaded to backend extraction pipeline.',
            type: 'info',
          },
          ...prev,
        ]);
        refreshLiveData();
        return;
      }

      setDemoInvoices((prev) => [newInvoice, ...prev]);
      if (demoAnalysis) {
        setReviews((prev) => ({
          ...prev,
          [newInvoice.id]: demoAnalysis,
        }));
      }
      setDemoAiActivity((prev) => [
        {
          id: `act-${Date.now()}`,
          timestamp: new Date().toISOString(),
          invoiceId: newInvoice.id,
          invoiceNumber: newInvoice.invoiceNumber,
          vendor: newInvoice.vendorName,
          action: `Preview Ready (${newInvoice.status})`,
          detail: 'Illustrative demo preview generated in browser (not sent to backend/Groq).',
          type: 'info',
        },
        ...prev,
      ]);
    },
    [dataMode, refreshLiveData]
  );

  const submitReviewerResolution = useCallback(
    async (invoice, resolutionPayload) => {
      const exceptionId = invoice.exceptionId || invoice.id;
      const response = await resolveException(exceptionId, resolutionPayload, dataMode);

      const statusMap = {
        approved: 'APPROVED',
        rejected: 'REJECTED',
        needs_more_information: dataMode === 'live' ? 'NEEDS_MORE_INFORMATION' : 'NEEDS_REVIEW',
      };

      const nextStatus = statusMap[resolutionPayload.decision] || 'NEEDS_REVIEW';

      const applyStatus = (list) =>
        list.map((inv) =>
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
        );

      if (dataMode === 'live') {
        setLiveInvoices(applyStatus);
      } else {
        setDemoInvoices(applyStatus);
      }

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

      const activityEntry = {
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
      };

      if (dataMode === 'live') {
        setLiveAiActivity((prev) => [activityEntry, ...prev]);
        refreshLiveData();
      } else {
        setDemoAiActivity((prev) => [activityEntry, ...prev]);
      }

      showToast(
        dataMode === 'live'
          ? `Decision submitted for ${invoice.invoiceNumber} to backend API.`
          : `Demo state updated for ${invoice.invoiceNumber}. Live Hindsight storage requires backend mode.`,
        nextStatus === 'APPROVED' ? 'success' : 'info'
      );

      return response;
    },
    [dataMode, showToast, refreshLiveData]
  );

  const metrics = useMemo(() => {
    const totalInvoices = invoices.length;
    const pendingApprovals = invoices.filter((i) =>
      [...FLAGGED_INVOICE_STATUSES, 'APPROVE'].includes(i.status)
    ).length;
    const flaggedInvoices = invoices.filter((i) =>
      FLAGGED_INVOICE_STATUSES.includes(i.status)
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

  const openExceptionCount = useMemo(() => {
    if (dataMode === 'live') {
      return liveExceptions.filter((e) =>
        OPEN_EXCEPTION_STATUSES.includes(String(e.status || '').toUpperCase())
      ).length;
    }
    return demoInvoices.filter((i) => FLAGGED_INVOICE_STATUSES.includes(i.status)).length;
  }, [dataMode, liveExceptions, demoInvoices]);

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
    liveExceptions,
    liveLoading,
    liveError,
    refreshLiveData,
    openExceptionCount,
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
