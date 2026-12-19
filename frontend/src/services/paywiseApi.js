import { apiRequest, API_ENDPOINTS } from './apiClient';
import { DEMO_INVOICES } from '../data/invoices';
import { DEMO_REVIEWS } from '../data/reviews';
import { DEMO_VENDORS } from '../data/vendors';

/**
 * PayWise API service layer.
 * Uses ONLY the 8 confirmed FastAPI endpoints in Live Mode:
 * - POST /api/invoices/upload
 * - GET /api/invoices
 * - GET /api/invoices/{id}
 * - GET /api/exceptions
 * - GET /api/exceptions/{id}
 * - POST /api/agent/analyze
 * - POST /api/exceptions/{id}/resolve
 * - GET /api/vendors/{id}/history
 *
 * In Demo Mode, returns clearly labelled illustrative data without claiming
 * live Groq processing or Hindsight memory persistence.
 */

const VALID_RECOMMENDATIONS = new Set(['APPROVE', 'HOLD', 'NEEDS_REVIEW']);

export function getCloudMatrixDemoReview(invoiceNumber = 'INV-2026-8892') {
  return {
    isDemo: true,
    ai: {
      recommendation: 'HOLD',
      risk_score: 84,
      risk_level: 'HIGH',
      explanation: `Invoice ${invoiceNumber} ($20,850.00) exceeds PO-2026-4510 ($18,000.00) by $2,850.00 (+15.8%) due to an unsupported "Priority Support & Onboarding Surcharge" — matching a previously held exception pattern for CloudMatrix.`,
      reasons: [
        'Purchase order discrepancy: +$2,850.00 Priority Support Surcharge is not authorized on PO-2026-4510',
        'Repeat vendor pattern: CloudMatrix INV-2026-8615 (Nov 2026) was previously placed on HOLD for an unsupported $2,400.00 support charge',
        'Variance (+15.8%) exceeds Company Policy AP-402 tolerance (> 5% or > $1,000)',
      ],
      memory_used: [
        'Previous CloudMatrix issue: INV-2026-8615 placed on HOLD (Nov 16, 2026) for unsupported $2,400.00 support charge',
        'Company Policy AP-402 requires HOLD / manual verification for uncontracted vendor surcharges',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Without historical memory, this $2,850.00 discrepancy might appear as a one-off variance. Hindsight recalled that CloudMatrix had an identical unsupported additional charge placed on HOLD on INV-2026-8615 in Nov 2026, escalating the recommendation to HOLD (Risk 84).',
      memory_used: [
        'Previous CloudMatrix issue: INV-2026-8615 placed on HOLD (Nov 16, 2026) for unsupported $2,400.00 support charge',
        'Company Policy AP-402 requires HOLD / manual verification for uncontracted vendor surcharges',
      ],
      relevant_memories: {
        previous_vendor_issues: [
          {
            id: 'cm-issue-1',
            title: 'Unsupported Additional Charge on INV-2026-8615',
            date: '2026-11-14',
            confidence: 0.96,
            summary:
              'CloudMatrix added an uncontracted $2,400.00 Priority Support & Onboarding fee not present on PO-2026-4190.',
            outcome: 'Finance placed INV-2026-8615 on HOLD and recorded reason; vendor issued $2,400.00 credit memo.',
          },
        ],
        previous_invoice_corrections: [
          {
            id: 'cm-corr-1',
            title: 'Stripped $2,400.00 Unapproved Support Add-on',
            date: '2026-11-16',
            confidence: 0.94,
            summary:
              'Reviewer Sarah Chen removed the unsupported support line item and released only the $18,000.00 PO-authorized compute spend.',
            correctedAmount: '$2,400.00 reduction',
          },
        ],
        company_payment_policies: [
          {
            id: 'cm-pol-1',
            code: 'AP-402',
            title: 'PO Variance & Uncontracted Surcharge Control',
            summary:
              'Invoices exceeding PO totals by > 5% or > $1,000 with uncontracted add-ons require HOLD until Procurement amendment or credit memo.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'cm-dec-1',
            invoiceNumber: 'INV-2026-8615',
            decision: 'HOLD -> Credit Memo Issued',
            reviewer: 'Sarah Chen (AP Lead)',
            date: '2026-11-16',
            note: 'Held payment; recorded reason: unsupported additional charge not in MSA or PO-2026-4190.',
          },
          {
            id: 'cm-dec-2',
            invoiceNumber: 'INV-2026-8390',
            decision: 'APPROVED',
            reviewer: 'Marcus Vance (Controller)',
            date: '2026-10-15',
            note: 'Base compute cluster matched $18,000.00 PO with no add-on charges.',
          },
        ],
      },
    },
  };
}

/**
 * Normalizes the confirmed backend AI response structure:
 * {
 *   recommendation: "APPROVE" | "HOLD" | "NEEDS_REVIEW",
 *   risk_score: number,
 *   risk_level: string,
 *   explanation: string,
 *   reasons: string[],
 *   memory_used: string[]
 * }
 */
export function normalizeAgentResponse(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const source = raw.latestAiAnalysis && typeof raw.latestAiAnalysis === 'object'
    ? raw.latestAiAnalysis
    : raw;
  const aiSource = source.ai && typeof source.ai === 'object' ? source.ai : source;
  const memSource = source.memory && typeof source.memory === 'object' ? source.memory : source;

  const rawRec = String(aiSource.recommendation || 'NEEDS_REVIEW').toUpperCase();
  const recommendation = VALID_RECOMMENDATIONS.has(rawRec) ? rawRec : 'NEEDS_REVIEW';

  const memoryUsed = Array.isArray(aiSource.memory_used)
    ? aiSource.memory_used
    : Array.isArray(memSource.memory_used)
    ? memSource.memory_used
    : [];

  const rawRelevant = memSource.relevant_memories ?? raw.relevant_memories ?? null;

  let categorizedRelevant = {
    previous_vendor_issues: [],
    previous_invoice_corrections: [],
    company_payment_policies: [],
    historical_approval_decisions: [],
  };
  let uncategorizedRelevant = [];

  if (Array.isArray(rawRelevant)) {
    uncategorizedRelevant = rawRelevant;
  } else if (rawRelevant && typeof rawRelevant === 'object') {
    categorizedRelevant = {
      previous_vendor_issues: Array.isArray(rawRelevant.previous_vendor_issues)
        ? rawRelevant.previous_vendor_issues
        : [],
      previous_invoice_corrections: Array.isArray(rawRelevant.previous_invoice_corrections)
        ? rawRelevant.previous_invoice_corrections
        : [],
      company_payment_policies: Array.isArray(rawRelevant.company_payment_policies)
        ? rawRelevant.company_payment_policies
        : [],
      historical_approval_decisions: Array.isArray(rawRelevant.historical_approval_decisions)
        ? rawRelevant.historical_approval_decisions
        : [],
    };
  }

  const categorizedCount =
    categorizedRelevant.previous_vendor_issues.length +
    categorizedRelevant.previous_invoice_corrections.length +
    categorizedRelevant.company_payment_policies.length +
    categorizedRelevant.historical_approval_decisions.length;

  const hasExplicitInfluence = typeof memSource.memory_influenced === 'boolean';
  const memoryInfluenced = hasExplicitInfluence
    ? memSource.memory_influenced
    : memoryUsed.length > 0 || categorizedCount > 0 || uncategorizedRelevant.length > 0;

  return {
    isDemo: Boolean(raw.isDemo),
    ai: {
      recommendation,
      risk_score: Number(aiSource.risk_score ?? 0),
      risk_level: String(aiSource.risk_level || 'MEDIUM').toUpperCase(),
      explanation: aiSource.explanation || '',
      reasons: Array.isArray(aiSource.reasons) ? aiSource.reasons : [],
      memory_used: memoryUsed,
      provider: aiSource.provider || source.provider || null,
      model: aiSource.model || source.model || null,
      is_fallback: Boolean(aiSource.is_fallback ?? source.is_fallback),
    },
    memory: {
      memory_influenced: memoryInfluenced,
      influence_summary:
        memSource.influence_summary ||
        (memoryInfluenced
          ? `Hindsight surfaced ${memoryUsed.length || categorizedCount || uncategorizedRelevant.length} historical reference(s) used in this evaluation.`
          : 'No prior vendor exceptions or adverse memories were applied.'),
      memory_used: memoryUsed,
      relevant_memories: categorizedRelevant,
      uncategorized_relevant_memories: uncategorizedRelevant,
    },
  };
}

export async function fetchInvoices(mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.LIST_INVOICES);
    const items = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
      ? data.items
      : data?.invoices || [];
    return { source: 'live', items };
  }
  return { source: 'demo', items: DEMO_INVOICES };
}

export async function fetchInvoiceById(id, mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.GET_INVOICE(id));
    return { source: 'live', item: data };
  }
  const found = DEMO_INVOICES.find((inv) => inv.id === id) || null;
  return { source: 'demo', item: found };
}

export async function uploadInvoicePdf(file, mode = 'demo') {
  if (mode === 'live') {
    const formData = new FormData();
    formData.append('file', file);
    const data = await apiRequest(API_ENDPOINTS.UPLOAD_INVOICE, {
      method: 'POST',
      body: formData,
    });
    return { source: 'live', result: data };
  }

  // Illustrative frontend-only CloudMatrix demo preview (does not call backend/Groq/Hindsight)
  const cleanName = file?.name?.replace(/\.pdf$/i, '') || 'CloudMatrix_INV-2026-8892';
  const generatedNumber = 'INV-2026-8892';
  const demoAnalysis = normalizeAgentResponse(getCloudMatrixDemoReview(generatedNumber));

  return {
    source: 'demo',
    isSimulatedPreview: true,
    demoAnalysis,
    result: {
      id: `inv-cloudmatrix-${Date.now()}`,
      exceptionId: `exc-cloudmatrix-${Date.now()}`,
      invoiceNumber: generatedNumber,
      fileName: file?.name || `${cleanName}.pdf`,
      vendorId: 'vnd-cloudmatrix',
      vendorName: 'CloudMatrix',
      vendorCode: 'VND-132',
      invoiceDate: '2026-12-16',
      dueDate: '2027-01-15',
      amount: 20850.0,
      subtotal: 20850.0,
      tax: 0.0,
      currency: 'USD',
      poNumber: 'PO-2026-4510',
      poAmount: 18000.0,
      status: 'HOLD',
      riskScore: 84,
      riskLevel: 'HIGH',
      paymentTerms: 'Net 30',
      department: 'Engineering',
      costCenter: 'CC-215 · Data Platform',
      bankLast4: '6194',
      expectedBankLast4: '6194',
      submittedBy: 'billing@cloudmatrix.io',
      extractedAt: new Date().toISOString(),
      exceptionCategory: 'Unsupported Additional Charge',
      exceptionSeverity: 'HIGH',
      exceptionSummary:
        'Invoice total ($20,850.00) exceeds PO-2026-4510 ($18,000.00) by $2,850.00 due to an uncontracted Priority Support & Onboarding Surcharge.',
      lineItems: [
        {
          id: 'li-cm-1',
          description: 'Managed Cloud Data Warehouse Cluster — Dec 2026',
          invoiceQty: 1,
          invoiceUnitPrice: 18000.0,
          invoiceTotal: 18000.0,
          poQty: 1,
          poUnitPrice: 18000.0,
          poTotal: 18000.0,
          variance: 0,
          matchStatus: 'MATCHED',
        },
        {
          id: 'li-cm-2',
          description: 'Priority Support & Onboarding Surcharge (Additional Charge)',
          invoiceQty: 1,
          invoiceUnitPrice: 2850.0,
          invoiceTotal: 2850.0,
          poQty: 0,
          poUnitPrice: 0,
          poTotal: 0,
          variance: 2850.0,
          matchStatus: 'UNMATCHED',
        },
      ],
    },
  };
}

export async function fetchExceptions(mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.LIST_EXCEPTIONS);
    const items = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
      ? data.items
      : data?.exceptions || [];
    return { source: 'live', items };
  }
  const flagged = DEMO_INVOICES.filter(
    (inv) => ['HOLD', 'NEEDS_REVIEW', 'REJECTED'].includes(inv.status) || inv.exceptionId
  );
  return { source: 'demo', items: flagged };
}

export async function fetchExceptionById(exceptionId, mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.GET_EXCEPTION(exceptionId));
    return { source: 'live', item: data };
  }
  const found = DEMO_INVOICES.find((inv) => inv.exceptionId === exceptionId) || null;
  return { source: 'demo', item: found };
}

export async function analyzeInvoiceWithAgent(payload, mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.ANALYZE_INVOICE, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return { source: 'live', data: normalizeAgentResponse(data) };
  }

  const invoiceId = payload?.invoice_id;
  if (invoiceId && String(invoiceId).startsWith('inv-cloudmatrix')) {
    return {
      source: 'demo',
      data: normalizeAgentResponse(getCloudMatrixDemoReview('INV-2026-8892')),
    };
  }

  const demoReview =
    DEMO_REVIEWS[invoiceId] || getCloudMatrixDemoReview(payload?.invoice_number || 'INV-2026-8892');

  return { source: 'demo', data: normalizeAgentResponse(demoReview) };
}

export async function resolveException(exceptionId, resolutionPayload, mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.RESOLVE_EXCEPTION(exceptionId), {
      method: 'POST',
      body: JSON.stringify(resolutionPayload),
    });
    return { source: 'live', result: data };
  }

  // In Demo Mode, explicitly return local simulation metadata without claiming Hindsight persistence
  return {
    source: 'demo',
    simulatedOnly: true,
    endpointPrepared: API_ENDPOINTS.RESOLVE_EXCEPTION(exceptionId),
    payloadPrepared: resolutionPayload,
    resolvedAt: new Date().toISOString(),
  };
}

export async function fetchVendorHistory(vendorId, mode = 'demo') {
  if (mode === 'live') {
    const data = await apiRequest(API_ENDPOINTS.GET_VENDOR_HISTORY(vendorId));
    return { source: 'live', history: data };
  }
  const vendor = DEMO_VENDORS.find((v) => v.id === vendorId) || null;
  return { source: 'demo', history: vendor };
}
