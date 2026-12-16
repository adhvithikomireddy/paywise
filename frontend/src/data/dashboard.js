/**
 * ILLUSTRATIVE DEMO DATA ONLY
 */

export const DEMO_ACTIVITY_SERIES = [
  { period: 'Jul', approved: 34, flagged: 6, totalPayables: 162000 },
  { period: 'Aug', approved: 41, flagged: 9, totalPayables: 198000 },
  { period: 'Sep', approved: 38, flagged: 7, totalPayables: 184500 },
  { period: 'Oct', approved: 46, flagged: 11, totalPayables: 229000 },
  { period: 'Nov', approved: 52, flagged: 8, totalPayables: 248000 },
  { period: 'Dec', approved: 29, flagged: 5, totalPayables: 179350 },
];

export const DEMO_RECENT_AI_ACTIVITY = [
  {
    id: 'act-1',
    timestamp: '2026-12-12T14:23:10Z',
    invoiceId: 'inv-1042',
    invoiceNumber: 'INV-2026-8841',
    vendor: 'Apex Freight Logistics',
    action: 'Flagged NEEDS_REVIEW (Risk 75)',
    detail: 'Groq detected +14.7% PO variance; Hindsight recalled Oct 2026 fuel surcharge dispute.',
    type: 'warning',
  },
  {
    id: 'act-2',
    timestamp: '2026-12-11T17:06:00Z',
    invoiceId: 'inv-1041',
    invoiceNumber: 'INV-2026-8839',
    vendor: 'Northstar Cloud Systems',
    action: 'Placed on HOLD (Risk 91)',
    detail: 'Unverified ACH change (****4490) + billing overlap with INV-2026-8812.',
    type: 'critical',
  },
  {
    id: 'act-3',
    timestamp: '2026-12-10T09:41:00Z',
    invoiceId: 'inv-1040',
    invoiceNumber: 'INV-2026-8834',
    vendor: 'Meridian Office Supply',
    action: 'Recommended APPROVE (Risk 12)',
    detail: '100% 3-way PO match; clean 12-month vendor track record.',
    type: 'success',
  },
  {
    id: 'act-4',
    timestamp: '2026-12-09T11:19:00Z',
    invoiceId: 'inv-1039',
    invoiceNumber: 'INV-2026-8828',
    vendor: 'Kestrel Precision Hardware',
    action: 'Flagged NEEDS_REVIEW (Risk 62)',
    detail: 'Unit price $460 conflicts with Q3 Hindsight price-lock memory ($428/unit).',
    type: 'warning',
  },
];

export const DEMO_NOTIFICATIONS = [
  {
    id: 'notif-1',
    title: 'Critical HOLD: Northstar Cloud Systems',
    description: 'INV-2026-8839 flagged for bank detail change (****4490) and period overlap.',
    time: '18m ago',
    severity: 'critical',
    invoiceId: 'inv-1041',
    unread: true,
  },
  {
    id: 'notif-2',
    title: 'Hindsight Recall: Apex Freight Logistics',
    description: 'Prior Tier 3 fuel surcharge dispute influenced review on INV-2026-8841.',
    time: '2h ago',
    severity: 'warning',
    invoiceId: 'inv-1042',
    unread: true,
  },
  {
    id: 'notif-3',
    title: 'Non-PO Policy Alert: Veridian Legal',
    description: 'INV-2026-8819 ($31,500) awaiting General Counsel sign-off.',
    time: '1d ago',
    severity: 'info',
    invoiceId: 'inv-1038',
    unread: false,
  },
];
