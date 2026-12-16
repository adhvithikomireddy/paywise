/**
 * ILLUSTRATIVE DEMO DATA ONLY
 * Represents how Hindsight long-term memory accumulates verified finance decisions.
 */

export const DEMO_MEMORY_INSIGHTS = {
  summaryStats: {
    totalMemories: 148,
    vendorIssuesRecorded: 34,
    verifiedResolutions: 62,
    activePolicies: 14,
    memoryInfluencedRate: '68%',
  },
  vendorIssues: [
    {
      id: 'mi-0',
      vendor: 'CloudMatrix',
      vendorId: 'vnd-cloudmatrix',
      category: 'Unsupported Additional Charge',
      severity: 'HIGH',
      recordedAt: '2026-11-16',
      summary:
        'Added an uncontracted $2,400.00 Priority Support & Onboarding charge to INV-2026-8615 not present on PO-2026-4190.',
      impactedInvoices: ['INV-2026-8615'],
      verifiedBy: 'Sarah Chen · AP Lead',
    },
    {
      id: 'mi-1',
      vendor: 'Apex Freight Logistics',
      vendorId: 'vnd-apex',
      category: 'Surcharge Overbilling',
      severity: 'HIGH',
      recordedAt: '2026-10-19',
      summary: 'Repeatedly billed Tier 3 fuel surcharges despite MSA Tier 2 rate cap.',
      impactedInvoices: ['INV-2026-8410', 'INV-2026-8841'],
      verifiedBy: 'Sarah Chen · AP Lead',
    },
    {
      id: 'mi-2',
      vendor: 'Apex Freight Logistics',
      vendorId: 'vnd-apex',
      category: 'Duplicate Submission',
      severity: 'CRITICAL',
      recordedAt: '2026-12-02',
      summary: 'Submitted duplicate linehaul invoice referencing already settled BOL #99240.',
      impactedInvoices: ['INV-2026-8798'],
      verifiedBy: 'Marcus Vance · Controller',
    },
    {
      id: 'mi-3',
      vendor: 'Kestrel Precision Hardware',
      vendorId: 'vnd-kestrel',
      category: 'Contract Rate Deviation',
      severity: 'MEDIUM',
      recordedAt: '2026-09-28',
      summary: 'Attempted aluminum pass-through pricing ($455/unit vs $428 contracted ceiling).',
      impactedInvoices: ['INV-2026-8304', 'INV-2026-8828'],
      verifiedBy: 'Elena Rostova · AP Specialist',
    },
    {
      id: 'mi-4',
      vendor: 'Northstar Cloud Systems',
      vendorId: 'vnd-northstar',
      category: 'Duplicate Portal Export',
      severity: 'MEDIUM',
      recordedAt: '2026-11-05',
      summary: 'Secondary automated portal exports can overlap primary monthly billing on the 6th.',
      impactedInvoices: ['INV-2026-8520', 'INV-2026-8839'],
      verifiedBy: 'David Park · VP Finance',
    },
  ],
  previousCorrections: [
    {
      id: 'mc-1',
      invoiceNumber: 'INV-2026-8410',
      vendor: 'Apex Freight Logistics',
      date: '2026-10-21',
      originalAmount: 36200.0,
      correctedAmount: 34100.0,
      actualCause: 'Uncontracted Tier 3 Fuel Surcharge',
      correctionNote: 'Stripped $2,100 fuel surcharge delta; vendor issued credit memo #CM-441.',
    },
    {
      id: 'mc-2',
      invoiceNumber: 'INV-2026-8304',
      vendor: 'Kestrel Precision Hardware',
      date: '2026-10-03',
      originalAmount: 18200.0,
      correctedAmount: 17120.0,
      actualCause: 'Unit Price Exceeded Contract Ceiling',
      correctionNote: 'Re-issued at $428/unit following Procurement price-lock confirmation.',
    },
    {
      id: 'mc-3',
      invoiceNumber: 'INV-2026-7991',
      vendor: 'Veridian Legal Advisory LLP',
      date: '2026-08-25',
      originalAmount: 27000.0,
      correctedAmount: 27000.0,
      actualCause: 'Missing Internal Matter Code',
      correctionNote: 'Added Matter #GC-2026-14 & General Counsel approval before releasing payment.',
    },
  ],
  verifiedResolutions: [
    {
      id: 'vr-0',
      exceptionId: 'exc-194',
      invoiceNumber: 'INV-2026-8615',
      vendor: 'CloudMatrix',
      decision: 'Held -> Credit Memo Required',
      actualCause: 'Uncontracted Vendor Surcharge',
      verificationStatus: 'Verified by Finance',
      retainedLesson:
        'Place future CloudMatrix invoices on HOLD if any uncontracted support or onboarding surcharge appears above PO-authorized compute spend.',
      resolvedAt: '2026-11-16T15:10:00Z',
    },
    {
      id: 'vr-1',
      exceptionId: 'exc-198',
      invoiceNumber: 'INV-2026-8798',
      vendor: 'Apex Freight Logistics',
      decision: 'Rejected',
      actualCause: 'Duplicate Invoice (BOL #99240)',
      verificationStatus: 'Verified by Controller',
      retainedLesson:
        'Cross-check BOL numbers across the past 30 days for Apex Freight before approving any linehaul invoice.',
      resolvedAt: '2026-12-02T16:40:00Z',
    },
    {
      id: 'vr-2',
      exceptionId: 'exc-189',
      invoiceNumber: 'INV-2026-8690',
      vendor: 'Meridian Office Supply',
      decision: 'Approved',
      actualCause: 'Exact 3-Way Match',
      verificationStatus: 'Verified by AP Lead',
      retainedLesson:
        'Meridian Office Supply orders under $10,000 with exact PO & receiving match can be recommended APPROVE.',
      resolvedAt: '2026-11-18T11:15:00Z',
    },
    {
      id: 'vr-3',
      exceptionId: 'exc-175',
      invoiceNumber: 'INV-2026-8304',
      vendor: 'Kestrel Precision Hardware',
      decision: 'Approved after Correction',
      actualCause: 'Vendor Billing Rate Error',
      verificationStatus: 'Verified by Procurement & AP',
      retainedLesson:
        'Enforce $428/unit price lock for CNC Enclosure Assembly Rev-C through Dec 31, 2026.',
      resolvedAt: '2026-10-03T14:50:00Z',
    },
  ],
  companyPolicies: [
    {
      id: 'pol-1',
      code: 'FIN-009',
      title: 'Vendor Bank Account Change Verification',
      threshold: 'All Amounts',
      owner: 'Corporate Treasury',
      rule: 'Any invoice showing a changed ACH routing or bank account number must be placed on HOLD until out-of-band phone verification is logged.',
    },
    {
      id: 'pol-2',
      code: 'AP-402',
      title: 'PO Variance & Surcharge Tolerance',
      threshold: '> 5% or > $1,000',
      owner: 'Accounts Payable',
      rule: 'Invoices exceeding purchase order totals by more than 5% or $1,000 require NEEDS_REVIEW and department owner justification.',
    },
    {
      id: 'pol-3',
      code: 'FIN-204',
      title: 'Non-PO Spend Authorization',
      threshold: '>= $10,000',
      owner: 'Controller Office',
      rule: 'Non-PO invoices at or above $10,000 must be held for VP or General Counsel written sign-off.',
    },
    {
      id: 'pol-4',
      code: 'AP-118',
      title: 'Freight Detention & Accessorial Proof',
      threshold: '> $250',
      owner: 'Supply Chain Ops',
      rule: 'Detention or demurrage fees over $250 require dock-stamped BOL arrival/departure logs.',
    },
  ],
  influenceExamples: [
    {
      id: 'inf-0',
      invoiceNumber: 'INV-2026-8892',
      vendor: 'CloudMatrix',
      withoutMemory: 'NEEDS_REVIEW · Risk 54 (Single-invoice PO variance check)',
      withMemory: 'HOLD · Risk 84 (HIGH) — Repeat unsupported additional charge detected',
      recalledMemory:
        'Recalled Nov 2026 HOLD on CloudMatrix INV-2026-8615 ($2,400 unsupported support surcharge) + Policy AP-402.',
      outcomeImpact:
        'Recognized the repeat uncontracted add-on pattern immediately and recommended HOLD instead of routine variance triage.',
    },
    {
      id: 'inf-1',
      invoiceNumber: 'INV-2026-8841',
      vendor: 'Apex Freight Logistics',
      withoutMemory: 'NEEDS_REVIEW · Risk 48 (Standard PO variance check)',
      withMemory: 'NEEDS_REVIEW · Risk 75 (HIGH) — Escalated surcharge & detention scrutiny',
      recalledMemory:
        'Recalled Oct 2026 Tier 3 fuel surcharge dispute ($2,100 credit memo) + Policy AP-402 + Policy AP-118.',
      outcomeImpact:
        'Prevented auto-tolerance pass and surfaced exact MSA clause & missing dock timestamp requirement for the reviewer.',
    },
    {
      id: 'inf-2',
      invoiceNumber: 'INV-2026-8839',
      vendor: 'Northstar Cloud Systems',
      withoutMemory: 'APPROVE · Risk 24 (Line items match PO-2026-4382)',
      withMemory: 'HOLD · Risk 91 (CRITICAL) — Blocked potential fraud / duplicate payout',
      recalledMemory:
        'Recalled INV-2026-8812 paid 5 days earlier on Dec 06 to ****1104 + Treasury Policy FIN-009.',
      outcomeImpact:
        'Even though line items matched PO amounts, Hindsight cross-referenced recent settlement timing and bank account history to stop a $24,900 payout.',
    },
    {
      id: 'inf-3',
      invoiceNumber: 'INV-2026-8828',
      vendor: 'Kestrel Precision Hardware',
      withoutMemory: 'APPROVE · Risk 32 (Within 8% temporary tolerance)',
      withMemory: 'NEEDS_REVIEW · Risk 62 (MEDIUM) — Contracted price lock enforced',
      recalledMemory:
        'Recalled Q3 aluminum surcharge resolution establishing $428/unit ceiling through Dec 31, 2026.',
      outcomeImpact:
        'Flagged $32/unit overcharge ($1,280 total) that would have slipped past a static percentage tolerance.',
    },
  ],
};
