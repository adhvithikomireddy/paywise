/**
 * ILLUSTRATIVE DEMO DATA ONLY
 * Shapes match the confirmed Groq AI response schema and separate Hindsight memory structure.
 */

export const DEMO_REVIEWS = {
  'inv-1042': {
    isDemo: true,
    ai: {
      recommendation: 'NEEDS_REVIEW',
      risk_score: 75,
      risk_level: 'HIGH',
      explanation:
        'Invoice amount ($48,750.00) differs from PO-2026-4410 ($42,500.00) by $6,250.00 (+14.7%), driven by unapproved fuel surcharge tier escalation and an unscheduled detention fee.',
      reasons: [
        'Purchase order mismatch (+14.7% above PO-2026-4410)',
        'Previous payment dispute with Apex Freight Logistics over fuel surcharges',
        'Unscheduled $1,750.00 warehouse detention fee lacks receiving sign-off',
      ],
      memory_used: [
        'Previous dispute with Apex Freight Logistics on Tier 3 fuel surcharge (Oct 2026)',
        'Company policy AP-402 requires manual review for freight variances > 5% or > $1,000',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Hindsight recalled a prior Oct 2026 surcharge dispute with this vendor and Policy AP-402, elevating the recommendation from routine variance check to HIGH-risk NEEDS_REVIEW.',
      memory_used: [
        'Previous dispute with Apex Freight Logistics on Tier 3 fuel surcharge (Oct 2026)',
        'Company policy AP-402 requires manual review for freight variances > 5% or > $1,000',
      ],
      relevant_memories: {
        previous_vendor_issues: [
          {
            id: 'mem-issue-1',
            title: 'Repeated Uncontracted Tier 3 Fuel Surcharge',
            date: '2026-10-19',
            confidence: 0.94,
            summary:
              'Apex Freight billed Tier 3 fuel surcharges on INV-2026-8410 despite contracted Tier 2 cap in Master Service Agreement.',
            outcome: 'Vendor issued $2,100 credit memo after AP dispute.',
          },
          {
            id: 'mem-issue-2',
            title: 'Duplicate Linehaul Submission (INV-2026-8798)',
            date: '2026-12-02',
            confidence: 0.89,
            summary:
              'BOL #99240 was submitted twice within 6 days; caught during pre-payment reconciliation.',
            outcome: 'Rejected and flagged vendor billing queue for heightened scrutiny.',
          },
        ],
        previous_invoice_corrections: [
          {
            id: 'mem-corr-1',
            title: 'Detention Fee Waived Without Dock Receipt',
            date: '2026-09-14',
            confidence: 0.91,
            summary:
              'Reviewer Sarah Chen stripped $1,200 detention fee when warehouse logs showed driver arrived outside scheduled window.',
            correctedAmount: '$1,200.00 reduction',
          },
        ],
        company_payment_policies: [
          {
            id: 'mem-pol-1',
            code: 'AP-402',
            title: 'PO Variance & Freight Surcharge Tolerance',
            summary:
              'Invoices exceeding PO total by > 5% or $1,000 require documented Supply Chain Manager sign-off before payment release.',
          },
          {
            id: 'mem-pol-2',
            code: 'AP-118',
            title: 'Accessorial & Detention Proof Requirement',
            summary:
              'All detention charges over $250 must include signed Bill of Lading timestamps from receiving dock.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-1',
            invoiceNumber: 'INV-2026-8410',
            decision: 'HOLD -> Partial Credit Issued',
            reviewer: 'Sarah Chen (AP Lead)',
            date: '2026-10-21',
            note: 'Approved base freight only; held surcharge until revised invoice received.',
          },
          {
            id: 'mem-dec-2',
            invoiceNumber: 'INV-2026-8592',
            decision: 'APPROVED',
            reviewer: 'Marcus Vance (Controller)',
            date: '2026-11-08',
            note: 'Exact PO match with signed BOL attached.',
          },
        ],
      },
    },
  },

  'inv-1041': {
    isDemo: true,
    ai: {
      recommendation: 'HOLD',
      risk_score: 91,
      risk_level: 'CRITICAL',
      explanation:
        'Remittance bank account (****4490) does not match verified vendor master account (****1104), and billing period overlaps INV-2026-8812 approved 5 days ago.',
      reasons: [
        'Unverified ACH bank account change detected (****1104 -> ****4490)',
        'Sender domain (northstarcloud.co) differs slightly from historical billing domain',
        'Identical $24,900.00 amount matches INV-2026-8812 settled on Dec 06',
      ],
      memory_used: [
        'Treasury Policy FIN-009 mandates out-of-band phone verification for any bank detail change',
        'Historical approval record shows INV-2026-8812 for $24,900 already covered Dec Kubernetes capacity',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Hindsight linked this submission to INV-2026-8812 approved 5 days prior and applied Treasury Policy FIN-009, escalating the risk score from 58 to 91 (HOLD).',
      memory_used: [
        'Treasury Policy FIN-009 mandates out-of-band phone verification for any bank detail change',
        'Historical approval record shows INV-2026-8812 for $24,900 already covered Dec Kubernetes capacity',
      ],
      relevant_memories: {
        previous_vendor_issues: [
          {
            id: 'mem-issue-3',
            title: 'Phishing Attempt Targeting Cloud Vendor Remittance',
            date: '2026-08-11',
            confidence: 0.87,
            summary:
              'Company-wide security advisory noted lookalike domain invoicing attempting ACH redirection on SaaS renewals.',
            outcome: 'Blocked payment prior to wire execution.',
          },
        ],
        previous_invoice_corrections: [
          {
            id: 'mem-corr-2',
            title: 'Monthly Billing Cycle Clarification',
            date: '2026-11-05',
            confidence: 0.93,
            summary:
              'Northstar invoices on the 6th of each month; mid-month invoices previously proved to be duplicate portal exports.',
            correctedAmount: '$24,900.00 duplicate voided',
          },
        ],
        company_payment_policies: [
          {
            id: 'mem-pol-3',
            code: 'FIN-009',
            title: 'Vendor Bank Account Change Verification',
            summary:
              'Any change to ACH/wire routing must be placed on immediate HOLD until Treasury completes callback verification on a pre-registered phone number.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-3',
            invoiceNumber: 'INV-2026-8812',
            decision: 'APPROVED',
            reviewer: 'David Park (VP Finance)',
            date: '2026-12-06',
            note: 'Verified PO-2026-4315 via primary ar@northstarcloud.co to account ****1104.',
          },
        ],
      },
    },
  },

  'inv-1040': {
    isDemo: true,
    ai: {
      recommendation: 'APPROVE',
      risk_score: 12,
      risk_level: 'LOW',
      explanation:
        'All 3 invoice line items, unit prices, and tax match PO-2026-4370 exactly. Vendor remittance details and payment terms match verified history.',
      reasons: [
        '100% three-way match across PO-2026-4370 and receiving log',
        'Vendor Meridian Office Supply has 18 consecutive clean approvals',
        'Bank account ****7730 matches verified treasury record',
      ],
      memory_used: [
        'Historical approval pattern shows zero exceptions for Meridian Office Supply over 12 months',
      ],
    },
    memory: {
      memory_influenced: false,
      influence_summary:
        'Hindsight confirmed clean historical compliance with no prior vendor disputes or policy conflicts.',
      memory_used: [
        'Historical approval pattern shows zero exceptions for Meridian Office Supply over 12 months',
      ],
      relevant_memories: {
        previous_vendor_issues: [],
        previous_invoice_corrections: [],
        company_payment_policies: [
          {
            id: 'mem-pol-4',
            code: 'AP-101',
            title: 'Straight-Through Processing Eligibility',
            summary:
              'Invoices under $10,000 with exact PO match and zero vendor exceptions qualify for single-click AP approval.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-4',
            invoiceNumber: 'INV-2026-8690',
            decision: 'APPROVED',
            reviewer: 'Sarah Chen (AP Lead)',
            date: '2026-11-18',
            note: 'Routine workplace hardware replenishment; paid on Net 30 schedule.',
          },
        ],
      },
    },
  },

  'inv-1039': {
    isDemo: true,
    ai: {
      recommendation: 'NEEDS_REVIEW',
      risk_score: 62,
      risk_level: 'MEDIUM',
      explanation:
        'Unit price for CNC Enclosure Assembly Rev-C ($460.00) exceeds PO-2026-4349 contracted rate ($428.00) by $32.00/unit ($1,280.00 total variance).',
      reasons: [
        'Unit price variance of +7.5% on 40 units vs. PO-2026-4349',
        'Vendor previously applied unapproved raw-material aluminum surcharge in Q3',
      ],
      memory_used: [
        'Previous Q3 correction recorded agreed price ceiling of $428/unit through Dec 31, 2026',
        'Policy AP-402 requires Procurement confirmation for unit price increases > 3%',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Hindsight retrieved a Q3 price-lock agreement ($428/unit) from a prior resolved exception, preventing an automated variance tolerance pass.',
      memory_used: [
        'Previous Q3 correction recorded agreed price ceiling of $428/unit through Dec 31, 2026',
        'Policy AP-402 requires Procurement confirmation for unit price increases > 3%',
      ],
      relevant_memories: {
        previous_vendor_issues: [
          {
            id: 'mem-issue-4',
            title: 'Unannounced Raw Material Price Pass-Through',
            date: '2026-09-28',
            confidence: 0.92,
            summary:
              'Kestrel invoiced $455/unit citing aluminum spot prices without executing a PO amendment.',
            outcome: 'Procurement enforced $428/unit price lock through year-end.',
          },
        ],
        previous_invoice_corrections: [
          {
            id: 'mem-corr-3',
            title: 'Unit Price Reverted to $428.00 on INV-2026-8304',
            date: '2026-10-01',
            confidence: 0.95,
            summary: 'Vendor issued revised invoice honoring contracted $428/unit pricing.',
            correctedAmount: '$1,080.00 reduction',
          },
        ],
        company_payment_policies: [
          {
            id: 'mem-pol-5',
            code: 'AP-402',
            title: 'Contracted Unit Price Variance Policy',
            summary:
              'Unit price variances exceeding 3% require a signed Procurement PO amendment.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-5',
            invoiceNumber: 'INV-2026-8304',
            decision: 'NEEDS_REVIEW -> Corrected & Approved',
            reviewer: 'Elena Rostova (AP Specialist)',
            date: '2026-10-03',
            note: 'Held until vendor re-issued at $428/unit per Q3 addendum.',
          },
        ],
      },
    },
  },

  'inv-1038': {
    isDemo: true,
    ai: {
      recommendation: 'HOLD',
      risk_score: 82,
      risk_level: 'HIGH',
      explanation:
        'Invoice for $31,500.00 arrived without a Purchase Order reference. Company procurement policy prohibits releasing non-PO spend above $10,000 without executive authorization.',
      reasons: [
        'Missing Purchase Order on $31,500.00 legal services invoice',
        'Exceeds $10,000 non-PO spend limit under Policy FIN-204',
        'Requires General Counsel itemized time-entry verification',
      ],
      memory_used: [
        'Policy FIN-204 blocks non-PO invoices > $10,000 pending executive sign-off',
        'Prior Veridian Legal invoice (Aug 2026) was approved retroactively after General Counsel verification',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Hindsight surfaced the prior August 2026 resolution pattern for Veridian Legal, confirming the spend is legitimate only after General Counsel time-sheet sign-off.',
      memory_used: [
        'Policy FIN-204 blocks non-PO invoices > $10,000 pending executive sign-off',
        'Prior Veridian Legal invoice (Aug 2026) was approved retroactively after General Counsel verification',
      ],
      relevant_memories: {
        previous_vendor_issues: [],
        previous_invoice_corrections: [
          {
            id: 'mem-corr-4',
            title: 'Missing Matter Code Added Retroactively',
            date: '2026-08-22',
            confidence: 0.88,
            summary:
              'Veridian omitted internal cost center & matter ID on Q3 invoice; General Counsel confirmed hours before release.',
            correctedAmount: 'No dollar change — metadata verified',
          },
        ],
        company_payment_policies: [
          {
            id: 'mem-pol-6',
            code: 'FIN-204',
            title: 'Non-PO Spend Authorization Threshold',
            summary:
              'Any non-PO invoice >= $10,000 must be placed on HOLD until department VP or General Counsel attaches written approval.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-6',
            invoiceNumber: 'INV-2026-7991',
            decision: 'HOLD -> Approved with GC Sign-off',
            reviewer: 'Marcus Vance (Controller)',
            date: '2026-08-25',
            note: 'Released after General Counsel attached verified matter #GC-2026-14.',
          },
        ],
      },
    },
  },

  'inv-1037': {
    isDemo: true,
    ai: {
      recommendation: 'APPROVE',
      risk_score: 14,
      risk_level: 'LOW',
      explanation:
        'Invoice matches PO-2026-4315 ($24,900.00) and routes to verified treasury account ****1104 on regular monthly schedule.',
      reasons: [
        'Exact line-item & total match with PO-2026-4315',
        'Verified billing domain ar@northstarcloud.co and master account ****1104',
      ],
      memory_used: [
        'Historical billing cadence confirms Northstar primary monthly invoice issues on the 6th',
      ],
    },
    memory: {
      memory_influenced: false,
      influence_summary:
        'Hindsight confirmed normal monthly billing cadence and verified bank details; no risk escalation required.',
      memory_used: [
        'Historical billing cadence confirms Northstar primary monthly invoice issues on the 6th',
      ],
      relevant_memories: {
        previous_vendor_issues: [],
        previous_invoice_corrections: [
          {
            id: 'mem-corr-1037',
            title: 'Monthly Billing Cycle Baseline',
            date: '2026-11-05',
            confidence: 0.93,
            summary: 'Primary Northstar cloud capacity invoices arrive on the 6th of each month.',
            correctedAmount: 'Reference baseline',
          },
        ],
        company_payment_policies: [
          {
            id: 'mem-pol-1037',
            code: 'AP-210',
            title: 'Recurring SaaS / Cloud Infrastructure Match',
            summary: 'Recurring PO-backed cloud bills matching master bank account clear standard approval.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-1037',
            invoiceNumber: 'INV-2026-8520',
            decision: 'APPROVED',
            reviewer: 'David Park (VP Finance)',
            date: '2026-11-06',
            note: 'Matched PO and verified account ****1104.',
          },
        ],
      },
    },
  },

  'inv-1036': {
    isDemo: true,
    ai: {
      recommendation: 'APPROVE',
      risk_score: 9,
      risk_level: 'LOW',
      explanation:
        'SOC 2 Type II penetration test milestone matches PO-2026-4290 ($14,500.00) with zero exceptions.',
      reasons: [
        '100% PO match on Milestone 2 deliverable',
        'Verified bank account ****3341 and clean vendor compliance record',
      ],
      memory_used: [
        'Prior Beacon Security milestone approvals completed with zero adjustments',
      ],
    },
    memory: {
      memory_influenced: false,
      influence_summary:
        'Hindsight verified clean milestone delivery history with no prior disputes or policy holds.',
      memory_used: [
        'Prior Beacon Security milestone approvals completed with zero adjustments',
      ],
      relevant_memories: {
        previous_vendor_issues: [],
        previous_invoice_corrections: [],
        company_payment_policies: [
          {
            id: 'mem-pol-1036',
            code: 'AP-105',
            title: 'Milestone Engagement Verification',
            summary: 'Security & audit milestones require PO match and InfoSec sign-off.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-1036',
            invoiceNumber: 'INV-2026-8402',
            decision: 'APPROVED',
            reviewer: 'Marcus Vance (Controller)',
            date: '2026-10-12',
            note: 'Milestone 1 verified and paid Net 30.',
          },
        ],
      },
    },
  },

  'inv-1035': {
    isDemo: true,
    ai: {
      recommendation: 'HOLD',
      risk_score: 88,
      risk_level: 'CRITICAL',
      explanation:
        'Duplicate submission detected: BOL #99240 and $11,200.00 linehaul charges match INV-2026-8761 already paid on Nov 28, 2026.',
      reasons: [
        'Exact duplicate line-item & BOL #99240 match against settled invoice INV-2026-8761',
        'Vendor Apex Freight Logistics has prior billing-queue exception history',
      ],
      memory_used: [
        'Historical payment record confirms INV-2026-8761 ($11,200.00) settled BOL #99240',
        'Company duplicate-prevention policy AP-004 requires immediate HOLD',
      ],
    },
    memory: {
      memory_influenced: true,
      influence_summary:
        'Hindsight matched BOL #99240 against settled Nov 2026 payment history and triggered an immediate duplicate HOLD.',
      memory_used: [
        'Historical payment record confirms INV-2026-8761 ($11,200.00) settled BOL #99240',
        'Company duplicate-prevention policy AP-004 requires immediate HOLD',
      ],
      relevant_memories: {
        previous_vendor_issues: [
          {
            id: 'mem-issue-1035',
            title: 'Tier 3 Fuel Surcharge Dispute',
            date: '2026-10-19',
            confidence: 0.94,
            summary: 'Prior billing discrepancies on Apex Freight invoices required credit memo reconciliation.',
            outcome: 'Vendor billing queue flagged for strict pre-payment verification.',
          },
        ],
        previous_invoice_corrections: [],
        company_payment_policies: [
          {
            id: 'mem-pol-1035',
            code: 'AP-004',
            title: 'Duplicate Bill of Lading / Invoice Block',
            summary: 'Any invoice referencing an already-settled BOL or matching vendor+amount within 30 days must be placed on HOLD.',
          },
        ],
        historical_approval_decisions: [
          {
            id: 'mem-dec-1035',
            invoiceNumber: 'INV-2026-8761',
            decision: 'APPROVED & PAID',
            reviewer: 'Sarah Chen (AP Lead)',
            date: '2026-11-20',
            note: 'Original BOL #99240 linehaul invoice settled Nov 28.',
          },
        ],
      },
    },
  },
};
