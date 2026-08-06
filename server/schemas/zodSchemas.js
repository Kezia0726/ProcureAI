/**
 * Zod Validation Schemas
 * ProcureGuard AI — Request/Response Payload Schema Validation
 *
 * All schemas used for:
 * 1. Express route validation (middleware/validate.js)
 * 2. Agent output shape enforcement
 * 3. Database insert validation
 */

const { z } = require('zod');

// ============================================================
// AUTH SCHEMAS
// ============================================================

const RegisterSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['procurement_officer', 'manager', 'vp', 'cfo', 'auditor']).default('procurement_officer'),
  department: z.string().min(1).optional(),
  cost_center: z.string().optional(),
});

const LoginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

// ============================================================
// PROCUREMENT SCHEMAS
// ============================================================

const ParseRequestSchema = z.object({
  ticket_text: z.string().min(10, 'Ticket text must be at least 10 characters').max(10000),
  ticket_source: z.enum(['jira', 'servicenow', 'manual', 'email']).default('manual'),
  department: z.string().optional(),
  cost_center: z.string().optional(),
  requester_id: z.string().uuid().optional(),
});

const PipelineRequestSchema = z.object({
  request_id: z.string().uuid('Invalid request ID'),
  force_rerun: z.boolean().default(false),
  skip_agents: z.array(z.string()).default([]),
});

const ApprovalRequestSchema = z.object({
  pipeline_run_id: z.string().uuid('Invalid pipeline run ID'),
  approver_role: z.enum(['manager', 'vp', 'cfo']),
  decision: z.enum(['approved', 'rejected']),
  notes: z.string().max(2000).optional(),
  hitl_token: z.string().min(10, 'HITL token required for approval'),
});

// ============================================================
// AGENT OUTPUT SCHEMAS (enforced on Gemini responses)
// ============================================================

const ParsedRequirementSchema = z.object({
  item_name: z.string(),
  description: z.string(),
  technical_specs: z.array(z.string()),
  quantity: z.number().int().positive(),
  unit_price_estimate: z.number().nonnegative(),
  total_budget: z.number().nonnegative(),
  department: z.string(),
  cost_center: z.string(),
  deadline: z.string(), // ISO date string
  urgency_level: z.enum(['Critical', 'High', 'Medium', 'Low']),
  priority: z.enum(['Critical', 'High', 'Medium', 'Low']),
  ambiguities: z.array(z.string()).default([]),
  confidence_score: z.number().min(0).max(100),
});

const BudgetValidationSchema = z.object({
  is_within_budget: z.boolean(),
  requested_amount: z.number(),
  available_budget: z.number(),
  budget_utilization_pct: z.number(),
  is_rush_request: z.boolean(),
  business_days_to_deadline: z.number().int(),
  approval_tier_required: z.enum(['self_approve', 'manager', 'vp', 'cfo']),
  approval_threshold: z.number(),
  policy_violations: z.array(z.string()).default([]),
  validation_status: z.enum(['approved', 'flagged', 'rejected']),
  validation_notes: z.string(),
});

const VendorProfileSchema = z.object({
  vendor_id: z.string().optional(),
  vendor_name: z.string(),
  performance_rating: z.number().min(0).max(10),
  delivery_sla_pct: z.number().min(0).max(100),
  avg_historical_price: z.number().nonnegative(),
  price_variance_pct: z.number(),
  total_past_contracts: z.number().int(),
  preferred_vendor: z.boolean(),
  volume_discount_available: z.boolean(),
  estimated_quote: z.number().nonnegative(),
  strengths: z.array(z.string()),
  weaknesses: z.array(z.string()),
  overall_rank: z.number().int().positive(),
});

const SanctionsScreeningSchema = z.object({
  vendor_name: z.string(),
  tax_id: z.string().optional(),
  risk_score: z.number().min(0).max(100),
  clearance_status: z.enum(['cleared', 'flagged', 'blocked']),
  sanctions_matches: z.array(z.string()).default([]),
  ownership_risks: z.array(z.string()).default([]),
  adverse_media: z.array(z.string()).default([]),
  last_screened: z.string(),
  recommended_action: z.enum(['proceed', 'escalate', 'reject']),
});

const NegotiationStrategySchema = z.object({
  target_vendor: z.string(),
  zopa_min: z.number(),
  zopa_max: z.number(),
  target_price: z.number(),
  opening_offer: z.number(),
  walk_away_price: z.number(),
  counter_offer_min: z.number(),
  counter_offer_max: z.number(),
  projected_savings_pct: z.number(),
  projected_savings_amount: z.number(),
  tactics: z.array(z.string()),
  recommended_concessions: z.array(z.string()),
  negotiation_rounds: z.number().int().positive(),
});

const NegotiationEmailSchema = z.object({
  to: z.string().email(),
  subject: z.string(),
  body: z.string(),
  round_number: z.number().int().positive(),
  offer_amount: z.number(),
  key_terms: z.array(z.string()),
  email_type: z.enum(['initial_rfq', 'counter_offer', 'acceptance', 'rejection']),
});

const FraudAnomalySchema = z.object({
  anomalies_detected: z.boolean(),
  total_risk_score: z.number().min(0).max(100),
  findings: z.array(z.object({
    type: z.string(),
    description: z.string(),
    severity: z.enum(['Critical', 'High', 'Medium', 'Low']),
    evidence: z.string(),
    recommended_action: z.string(),
  })),
  duplicate_invoice_risk: z.boolean(),
  split_purchase_risk: z.boolean(),
  routing_change_risk: z.boolean(),
  conflict_of_interest_risk: z.boolean(),
  overall_fraud_risk: z.enum(['None', 'Low', 'Medium', 'High', 'Critical']),
});

const PolicyValidationSchema = z.object({
  overall_compliance_score: z.number().min(0).max(100),
  checks: z.array(z.object({
    policy_name: z.string(),
    category: z.enum(['FCPA', 'GDPR', 'Internal', 'AML', 'ESG', 'Insurance']),
    status: z.enum(['pass', 'fail', 'warning', 'not_applicable']),
    details: z.string(),
    required_action: z.string().optional(),
  })),
  three_bid_requirement_met: z.boolean(),
  approval_hierarchy_compliant: z.boolean(),
  data_privacy_cleared: z.boolean(),
  anti_bribery_cleared: z.boolean(),
  blockers: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
});

const AuditLineageSchema = z.object({
  procurement_id: z.string().uuid(),
  timeline: z.array(z.object({
    timestamp: z.string(),
    agent: z.string(),
    action: z.string(),
    input_summary: z.string(),
    output_summary: z.string(),
    status: z.enum(['success', 'warning', 'error']),
  })),
  original_ticket: z.string(),
  parsed_requirement: z.any().optional(),
  vendor_shortlist: z.array(z.any()).optional(),
  negotiation_transcript: z.array(z.any()).optional(),
  compliance_report: z.any().optional(),
  approval_chain: z.array(z.object({
    approver: z.string(),
    role: z.string(),
    decision: z.string(),
    timestamp: z.string(),
    notes: z.string().optional(),
  })).default([]),
  final_po_amount: z.number().optional(),
  selected_vendor: z.string().optional(),
});

const AuditDossierSchema = z.object({
  dossier_id: z.string().uuid(),
  procurement_id: z.string().uuid(),
  executive_summary: z.string(),
  risk_level: z.enum(['Low', 'Medium', 'High', 'Critical']),
  compliance_score: z.number().min(0).max(100),
  sections: z.object({
    executive_summary: z.string(),
    risk_assessment: z.string(),
    compliance_certification: z.string(),
    agent_execution_log: z.string(),
    approval_chain: z.string(),
    financial_summary: z.string(),
  }),
  sha256_hash: z.string().length(64),
  fingerprint: z.string(),
  generated_at: z.string(),
  is_tamper_evident: z.boolean().default(true),
});

const ProcurementPipelineSchema = z.object({
  request_id: z.string().uuid(),
  status: z.enum(['pending', 'parsing', 'sourcing', 'negotiating', 'compliance_check', 'audit', 'awaiting_approval', 'approved', 'rejected', 'erp_committed', 'failed']),
  agent_states: z.record(z.object({
    status: z.enum(['idle', 'running', 'complete', 'error', 'skipped']),
    started_at: z.string().optional(),
    completed_at: z.string().optional(),
    error: z.string().optional(),
  })),
  parsed_requirement: z.any().optional(),
  budget_validation: z.any().optional(),
  vendor_profiles: z.array(z.any()).default([]),
  sanctions_results: z.array(z.any()).default([]),
  negotiation_strategy: z.any().optional(),
  negotiation_emails: z.array(z.any()).default([]),
  fraud_analysis: z.any().optional(),
  policy_validation: z.any().optional(),
  audit_dossier: z.any().optional(),
  compliance_score: z.number().min(0).max(100).default(0),
  selected_vendor: z.string().optional(),
  final_price: z.number().optional(),
  savings_amount: z.number().optional(),
  savings_pct: z.number().optional(),
});

// ============================================================
// DASHBOARD SCHEMAS
// ============================================================

const DashboardMetricsSchema = z.object({
  total_spend_ytd: z.number(),
  savings_negotiated_ytd: z.number(),
  savings_pct_avg: z.number(),
  compliance_score_avg: z.number(),
  total_requests: z.number().int(),
  pending_approvals: z.number().int(),
  active_pipelines: z.number().int(),
  completed_pipelines: z.number().int(),
  flagged_transactions: z.number().int(),
  agent_task_counts: z.record(z.number().int()),
  top_vendors: z.array(z.object({
    name: z.string(),
    contracts: z.number().int(),
    total_spend: z.number(),
  })),
  compliance_trend: z.array(z.object({
    date: z.string(),
    score: z.number(),
  })),
});

module.exports = {
  // Auth
  RegisterSchema,
  LoginSchema,
  // Procurement Request
  ParseRequestSchema,
  PipelineRequestSchema,
  ApprovalRequestSchema,
  // Agent Outputs
  ParsedRequirementSchema,
  BudgetValidationSchema,
  VendorProfileSchema,
  SanctionsScreeningSchema,
  NegotiationStrategySchema,
  NegotiationEmailSchema,
  FraudAnomalySchema,
  PolicyValidationSchema,
  AuditLineageSchema,
  AuditDossierSchema,
  ProcurementPipelineSchema,
  // Dashboard
  DashboardMetricsSchema,
};
