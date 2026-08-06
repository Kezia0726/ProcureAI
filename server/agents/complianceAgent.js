/**
 * Agent 4: Transaction Scanning & Policy Compliance Agent
 * Sub-Agent 4A: Fraud & Anomaly Detector
 * Sub-Agent 4B: Regulatory & Corporate Policy Validator
 *
 * ProcureGuard AI — Compliance Enforcement Layer
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const { supabaseAdmin } = require('../db/supabase');

const FRAUD_SCHEMA = {
  type: 'object',
  properties: {
    anomalies_detected: { type: 'boolean' },
    total_risk_score: { type: 'number' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          description: { type: 'string' },
          severity: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
          evidence: { type: 'string' },
          recommended_action: { type: 'string' },
        },
        required: ['type', 'description', 'severity'],
      },
    },
    duplicate_invoice_risk: { type: 'boolean' },
    split_purchase_risk: { type: 'boolean' },
    routing_change_risk: { type: 'boolean' },
    conflict_of_interest_risk: { type: 'boolean' },
    overall_fraud_risk: { type: 'string', enum: ['None', 'Low', 'Medium', 'High', 'Critical'] },
    fraud_risk_summary: { type: 'string' },
  },
  required: ['anomalies_detected', 'total_risk_score', 'overall_fraud_risk'],
};

const POLICY_SCHEMA = {
  type: 'object',
  properties: {
    overall_compliance_score: { type: 'number' },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          policy_name: { type: 'string' },
          category: { type: 'string', enum: ['FCPA', 'GDPR', 'Internal', 'AML', 'ESG', 'Insurance'] },
          status: { type: 'string', enum: ['pass', 'fail', 'warning', 'not_applicable'] },
          details: { type: 'string' },
          required_action: { type: 'string' },
        },
        required: ['policy_name', 'category', 'status', 'details'],
      },
    },
    three_bid_requirement_met: { type: 'boolean' },
    approval_hierarchy_compliant: { type: 'boolean' },
    data_privacy_cleared: { type: 'boolean' },
    anti_bribery_cleared: { type: 'boolean' },
    blockers: { type: 'array', items: { type: 'string' } },
    warnings: { type: 'array', items: { type: 'string' } },
    certification_statement: { type: 'string' },
  },
  required: ['overall_compliance_score', 'checks', 'blockers'],
};

// ─────────────────────────────────────────────
// SUB-AGENT 4A: Fraud & Anomaly Detector
// ─────────────────────────────────────────────

async function runFraudDetector(parsedRequirement, negotiationResult, pipelineContext) {
  console.log('[Sub-Agent 4A] Starting Fraud & Anomaly Detection...');
  const startTime = Date.now();

  // Check for historical duplicates in the DB
  const { data: recentRequests } = await supabaseAdmin
    .from('procurement_requests')
    .select('id, raw_ticket, total_budget, department, created_at')
    .eq('department', parsedRequirement.department || '')
    .gte('created_at', new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString())
    .order('created_at', { ascending: false })
    .limit(10);

  const userPrompt = `Perform fraud and anomaly detection analysis on this procurement transaction.

CURRENT TRANSACTION:
- Item: ${parsedRequirement.item_name}
- Amount: $${negotiationResult?.final_price || parsedRequirement.total_budget}
- Vendor: ${negotiationResult?.target_vendor || 'Not yet selected'}
- Department: ${parsedRequirement.department}
- Requester ID: ${pipelineContext.user_id || 'Unknown'}
- Urgency: ${parsedRequirement.urgency_level}
- Budget: $${parsedRequirement.total_budget}
- Quantity: ${parsedRequirement.quantity}

RECENT DEPARTMENT TRANSACTIONS (last 90 days):
${JSON.stringify(recentRequests || [], null, 2)}

NEGOTIATION SUMMARY:
- Final Price: $${negotiationResult?.final_price || 'N/A'}
- Savings: ${negotiationResult?.savings_pct || 0}%
- Rounds: ${negotiationResult?.rounds_completed || 0}

Analyze for:
1. Duplicate/near-duplicate invoice risk (same vendor, similar amount, close dates)
2. Split-purchasing evasion (transactions just below approval thresholds)
3. Suspicious round-number amounts
4. Unusually rapid approval requests
5. Vendor-requester relationship conflicts
6. Pricing anomalies vs. market rate`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.FRAUD_DETECTOR,
    userPrompt,
    responseSchema: FRAUD_SCHEMA,
    temperature: 0.1,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 4A] Fraud analysis complete in ${duration}ms. Risk level: ${result.overall_fraud_risk}`);

  return {
    agent: 'fraud_detector',
    sub_agent_id: '4A',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUB-AGENT 4B: Regulatory & Corporate Policy Validator
// ─────────────────────────────────────────────

async function runPolicyValidator(parsedRequirement, negotiationResult, sourcingResult, budgetValidation) {
  console.log('[Sub-Agent 4B] Starting Policy Validation...');
  const startTime = Date.now();

  const vendorCount = (sourcingResult?.qualified_vendors || sourcingResult?.vendor_profiles || []).length;

  const userPrompt = `Validate this procurement transaction against all regulatory and corporate policies.

TRANSACTION DETAILS:
- Item: ${parsedRequirement.item_name}
- Final Amount: $${negotiationResult?.final_price || parsedRequirement.total_budget}
- Vendor: ${negotiationResult?.target_vendor || 'Not yet selected'}
- Vendor Country: ${sourcingResult?.qualified_vendors?.[0]?.country || 'Unknown'}
- Department: ${parsedRequirement.department}
- Approval Tier Required: ${budgetValidation?.approval_tier_required || 'Unknown'}
- Rush Request: ${parsedRequirement.urgency_level === 'Critical'}

COMPLIANCE CHECKS TO PERFORM:
1. FCPA (Foreign Corrupt Practices Act):
   - Is the vendor in a high-risk jurisdiction?
   - Any government-affiliated vendor contacts?
   
2. GDPR/Data Privacy:
   - Does vendor handle EU personal data?
   - DPA (Data Processing Agreement) required?
   
3. Three-Bid Requirement:
   - Amount: $${negotiationResult?.final_price || parsedRequirement.total_budget}
   - Vendors quoted: ${vendorCount}
   - Threshold: $25,000 requires 3+ bids
   
4. Internal Spending Controls:
   - Payment terms compliance
   - Insurance and indemnification
   - Approval hierarchy adherence: ${budgetValidation?.approval_tier_required}
   
5. ESG Requirements:
   - Environmental certifications
   - Diversity supplier status
   
6. AML Controls:
   - Payment routing verification
   - Beneficial ownership disclosure

Assess each policy area and compute an overall compliance score (0-100%).`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.POLICY_VALIDATOR,
    userPrompt,
    responseSchema: POLICY_SCHEMA,
    temperature: 0.1,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 4B] Policy validation complete in ${duration}ms. Compliance score: ${result.overall_compliance_score}%`);

  return {
    agent: 'policy_validator',
    sub_agent_id: '4B',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUPERVISOR: Compliance Agent (Agent 4)
// ─────────────────────────────────────────────

async function runComplianceAgent(parsedRequirement, negotiationResult, sourcingResult, budgetValidation, context = {}) {
  console.log('[Agent 4] Compliance Agent initializing...');
  const agentStart = Date.now();

  const agentState = {
    compliance_agent: { status: 'running', started_at: new Date().toISOString() },
    fraud_detector: { status: 'running', started_at: new Date().toISOString() },
    policy_validator: { status: 'idle' },
  };

  // Run Sub-Agent 4A
  const fraudResult = await runFraudDetector(parsedRequirement, negotiationResult, context);
  agentState.fraud_detector = { status: 'complete', completed_at: new Date().toISOString() };

  // Run Sub-Agent 4B
  agentState.policy_validator = { status: 'running', started_at: new Date().toISOString() };
  const policyResult = await runPolicyValidator(parsedRequirement, negotiationResult, sourcingResult, budgetValidation);
  agentState.policy_validator = { status: 'complete', completed_at: new Date().toISOString() };

  // Composite compliance score: 60% policy + 40% fraud (inverted)
  const fraudPenalty = (fraudResult.result.total_risk_score || 0) * 0.4;
  const policyScore = policyResult.result.overall_compliance_score || 0;
  const compositeScore = Math.max(0, Math.min(100, policyScore * 0.6 + (100 - fraudPenalty) * 0.4));

  // Determine compliance verdict
  const blockers = [
    ...(policyResult.result.blockers || []),
    ...(fraudResult.result.findings || []).filter(f => f.severity === 'Critical').map(f => f.description),
  ];

  const complianceStatus = blockers.length > 0 ? 'blocked'
    : compositeScore >= 75 ? 'compliant'
      : compositeScore >= 50 ? 'conditional'
        : 'non_compliant';

  agentState.compliance_agent = { status: 'complete', completed_at: new Date().toISOString() };
  const totalDuration = Date.now() - agentStart;
  console.log(`[Agent 4] Compliance Agent complete. Score: ${compositeScore.toFixed(1)}% Status: ${complianceStatus} in ${totalDuration}ms`);

  return {
    agent: 'compliance_agent',
    agent_id: '4',
    compliance_score: Math.round(compositeScore * 10) / 10,
    compliance_status: complianceStatus,
    fraud_analysis: fraudResult.result,
    policy_validation: policyResult.result,
    blockers,
    warnings: policyResult.result.warnings || [],
    anomalies: fraudResult.result.findings || [],
    agent_states: agentState,
    sub_agent_outputs: { '4A': fraudResult, '4B': policyResult },
    total_duration_ms: totalDuration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { runComplianceAgent, runFraudDetector, runPolicyValidator };
