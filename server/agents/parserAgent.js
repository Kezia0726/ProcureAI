/**
 * Agent 1: Requirement Parser Agent
 * Sub-Agent 1A: Specification Extractor
 * Sub-Agent 1B: Budget & Deadline Validator
 *
 * ProcureGuard AI — Parsing Layer
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const { supabaseAdmin } = require('../db/supabase');
const { v4: uuidv4 } = require('uuid');

// ─────────────────────────────────────────────
// GEMINI RESPONSE SCHEMAS (for structured output)
// ─────────────────────────────────────────────

const SPEC_SCHEMA = {
  type: 'object',
  properties: {
    item_name: { type: 'string' },
    description: { type: 'string' },
    technical_specs: { type: 'array', items: { type: 'string' } },
    quantity: { type: 'number' },
    unit_price_estimate: { type: 'number' },
    total_budget: { type: 'number' },
    department: { type: 'string' },
    cost_center: { type: 'string' },
    deadline: { type: 'string' },
    urgency_level: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
    priority: { type: 'string', enum: ['Critical', 'High', 'Medium', 'Low'] },
    ambiguities: { type: 'array', items: { type: 'string' } },
    confidence_score: { type: 'number' },
    vendor_category: { type: 'string' },
    preferred_vendors: { type: 'array', items: { type: 'string' } },
  },
  required: ['item_name', 'description', 'quantity', 'total_budget', 'urgency_level'],
};

const BUDGET_SCHEMA = {
  type: 'object',
  properties: {
    is_within_budget: { type: 'boolean' },
    requested_amount: { type: 'number' },
    available_budget: { type: 'number' },
    budget_utilization_pct: { type: 'number' },
    is_rush_request: { type: 'boolean' },
    business_days_to_deadline: { type: 'number' },
    approval_tier_required: { type: 'string', enum: ['self_approve', 'manager', 'vp', 'cfo'] },
    approval_threshold: { type: 'number' },
    policy_violations: { type: 'array', items: { type: 'string' } },
    validation_status: { type: 'string', enum: ['approved', 'flagged', 'rejected'] },
    validation_notes: { type: 'string' },
  },
  required: ['is_within_budget', 'approval_tier_required', 'validation_status'],
};

// ─────────────────────────────────────────────
// SUB-AGENT 1A: Specification Extractor
// ─────────────────────────────────────────────

async function runSpecExtractor(ticketText, context = {}) {
  console.log('[Sub-Agent 1A] Starting Specification Extractor...');
  const startTime = Date.now();

  const userPrompt = `Parse the following procurement ticket and extract all specifications in structured JSON format.

TICKET TEXT:
${ticketText}

CONTEXT:
- Department: ${context.department || 'Unknown'}
- Cost Center: ${context.cost_center || 'Unknown'}
- Source System: ${context.ticket_source || 'manual'}
- Current Date: ${new Date().toISOString().split('T')[0]}

Extract every detail. If information is missing, note it in the ambiguities array. Estimate budget if not explicitly stated.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.SPEC_EXTRACTOR,
    userPrompt,
    responseSchema: SPEC_SCHEMA,
    temperature: 0.2,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 1A] Specification extraction complete in ${duration}ms. Confidence: ${result.confidence_score}%`);

  return {
    agent: 'spec_extractor',
    sub_agent_id: '1A',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUB-AGENT 1B: Budget & Deadline Validator
// ─────────────────────────────────────────────

async function runBudgetValidator(parsedSpecs, context = {}) {
  console.log('[Sub-Agent 1B] Starting Budget & Deadline Validator...');
  const startTime = Date.now();

  // Fetch department cost center balance from DB
  let costCenterData = { available_budget: 999999, spent_ytd: 0, department: parsedSpecs.department };
  if (context.cost_center) {
    const { data } = await supabaseAdmin
      .from('cost_centers')
      .select('*')
      .eq('code', context.cost_center)
      .single();
    if (data) costCenterData = data;
  }

  const userPrompt = `Validate the following parsed procurement request against budget and policy rules.

PARSED SPECS:
${JSON.stringify(parsedSpecs, null, 2)}

COST CENTER DATA:
- Department: ${costCenterData.department}
- Annual Budget: $${costCenterData.annual_budget || 'N/A'}
- Available Remaining: $${costCenterData.remaining_budget || costCenterData.available_budget || 999999}
- Spent YTD: $${costCenterData.spent_ytd || 0}

APPROVAL THRESHOLDS:
- Self-approve: up to $5,000
- Manager approval: $5,001 – $25,000
- VP approval: $25,001 – $100,000
- CFO approval: $100,001+

Current date: ${new Date().toISOString().split('T')[0]}

Assess urgency, check budget sufficiency, and determine required approval tier.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.BUDGET_VALIDATOR,
    userPrompt,
    responseSchema: BUDGET_SCHEMA,
    temperature: 0.1,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 1B] Budget validation complete in ${duration}ms. Status: ${result.validation_status}`);

  return {
    agent: 'budget_validator',
    sub_agent_id: '1B',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUPERVISOR: Requirement Parser Agent (Agent 1)
// ─────────────────────────────────────────────

async function runParserAgent(ticketText, context = {}) {
  console.log('[Agent 1] Requirement Parser Agent initializing...');
  const agentStart = Date.now();

  // Emit initial state
  const agentState = {
    parser_agent: { status: 'running', started_at: new Date().toISOString() },
    spec_extractor: { status: 'running', started_at: new Date().toISOString() },
    budget_validator: { status: 'idle' },
  };

  // Run Sub-Agent 1A
  const specResult = await runSpecExtractor(ticketText, context);
  agentState.spec_extractor = { status: 'complete', completed_at: new Date().toISOString() };

  // Run Sub-Agent 1B with results from 1A
  agentState.budget_validator = { status: 'running', started_at: new Date().toISOString() };
  const budgetResult = await runBudgetValidator(specResult.result, context);
  agentState.budget_validator = { status: 'complete', completed_at: new Date().toISOString() };

  // Persist parsed requirement to DB
  let requestId = context.request_id || uuidv4();
  try {
    const { data } = await supabaseAdmin
      .from('procurement_requests')
      .upsert({
        id: requestId,
        user_id: context.user_id,
        raw_ticket: ticketText,
        parsed_specs: specResult.result,
        status: budgetResult.result.validation_status === 'rejected' ? 'rejected' : 'parsed',
        total_budget: specResult.result.total_budget,
        department: specResult.result.department || context.department,
        deadline: specResult.result.deadline,
      })
      .select('id')
      .single();
    if (data) requestId = data.id;
  } catch (dbErr) {
    console.warn('[Agent 1] DB upsert skipped:', dbErr.message);
  }

  agentState.parser_agent = { status: 'complete', completed_at: new Date().toISOString() };
  const totalDuration = Date.now() - agentStart;
  console.log(`[Agent 1] Parser Agent complete in ${totalDuration}ms`);

  return {
    agent: 'parser_agent',
    agent_id: '1',
    request_id: requestId,
    parsed_requirement: specResult.result,
    budget_validation: budgetResult.result,
    agent_states: agentState,
    sub_agent_outputs: { '1A': specResult, '1B': budgetResult },
    total_duration_ms: totalDuration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { runParserAgent, runSpecExtractor, runBudgetValidator };
