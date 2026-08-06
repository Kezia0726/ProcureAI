/**
 * Agent 6: Executive Coordinator Agent
 *
 * ProcureGuard AI — Orchestration & Control Layer
 *
 * Oversees all 5 supervisor agents, streams execution metrics via SSE,
 * enforces Human-In-The-Loop (HITL) CFO sign-off, and commits to ERP.
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const { supabaseAdmin } = require('../db/supabase');
const { runParserAgent } = require('./parserAgent');
const { runSourcingAgent } = require('./sourcingAgent');
const { runNegotiationAgent } = require('./negotiationAgent');
const { runComplianceAgent } = require('./complianceAgent');
const { runAuditAgent } = require('./auditAgent');
const { v4: uuidv4 } = require('uuid');

// Master agent state tracker for SSE streaming
const pipelineRegistry = new Map();

/**
 * Initialize a pipeline run state object.
 */
function createPipelineState(requestId) {
  return {
    pipeline_run_id: uuidv4(),
    request_id: requestId,
    status: 'initializing',
    progress_pct: 0,
    agent_states: {
      coordinator: { status: 'running', started_at: new Date().toISOString() },
      parser_agent: { status: 'idle' },
      spec_extractor: { status: 'idle' },
      budget_validator: { status: 'idle' },
      sourcing_agent: { status: 'idle' },
      vendor_profiler: { status: 'idle' },
      sanctions_screener: { status: 'idle' },
      negotiation_agent: { status: 'idle' },
      game_theory: { status: 'idle' },
      email_drafter: { status: 'idle' },
      compliance_agent: { status: 'idle' },
      fraud_detector: { status: 'idle' },
      policy_validator: { status: 'idle' },
      audit_agent: { status: 'idle' },
      lineage_builder: { status: 'idle' },
      crypto_proof: { status: 'idle' },
    },
    parsed_requirement: null,
    budget_validation: null,
    vendor_profiles: [],
    qualified_vendors: [],
    sanctions_results: [],
    negotiation_strategy: null,
    negotiation_transcript: [],
    final_price: null,
    target_vendor: null,
    savings_amount: null,
    savings_pct: null,
    fraud_analysis: null,
    policy_validation: null,
    compliance_score: 0,
    compliance_status: 'pending',
    audit_dossier: null,
    sha256_hash: null,
    dossier_id: null,
    erp_committed: false,
    hitl_required: false,
    hitl_tier: null,
    errors: [],
    started_at: new Date().toISOString(),
    completed_at: null,
  };
}

/**
 * Merge sub-agent state updates into the master pipeline state.
 */
function mergeAgentStates(pipelineState, agentOutput) {
  if (agentOutput.agent_states) {
    for (const [key, val] of Object.entries(agentOutput.agent_states)) {
      pipelineState.agent_states[key] = { ...pipelineState.agent_states[key], ...val };
    }
  }
}

/**
 * Persist pipeline state to Supabase.
 */
async function persistPipelineState(pipelineState) {
  try {
    const { error } = await supabaseAdmin
      .from('procurement_pipeline_runs')
      .upsert({
        id: pipelineState.pipeline_run_id,
        request_id: pipelineState.request_id,
        agent_states: pipelineState.agent_states,
        negotiation_transcript: pipelineState.negotiation_transcript,
        compliance_score: pipelineState.compliance_score,
        anomalies: pipelineState.fraud_analysis?.findings || [],
        status: pipelineState.status,
        erp_committed: pipelineState.erp_committed,
        updated_at: new Date().toISOString(),
      });
    if (error) console.warn('[Coordinator] DB persist warning:', error.message);
  } catch (err) {
    console.warn('[Coordinator] DB persist failed:', err.message);
  }
}

// ─────────────────────────────────────────────
// MAIN PIPELINE ORCHESTRATOR
// ─────────────────────────────────────────────

/**
 * Run the full 12-agent procurement pipeline.
 * Streams state updates via callback for SSE delivery.
 *
 * @param {string} ticketText - Raw procurement ticket text
 * @param {Object} context - { user_id, department, cost_center, ticket_source }
 * @param {Function} onStateUpdate - Callback for SSE event streaming
 * @returns {Object} Final pipeline state
 */
async function runFullPipeline(ticketText, context = {}, onStateUpdate = () => {}) {
  console.log('\n[Coordinator] ═══════════════════════════════════════════');
  console.log('[Coordinator] ProcureGuard AI Pipeline Initiated');
  console.log('[Coordinator] ═══════════════════════════════════════════\n');

  const pipelineState = createPipelineState(context.request_id || uuidv4());
  pipelineRegistry.set(pipelineState.pipeline_run_id, pipelineState);

  const emit = (update) => {
    Object.assign(pipelineState, update);
    onStateUpdate({ ...pipelineState });
    persistPipelineState(pipelineState).catch(() => {});
  };

  try {
    // ── STAGE 1: PARSING (Agents 1, 1A, 1B) ──────────────
    emit({ status: 'parsing', progress_pct: 5 });
    console.log('[Coordinator] Stage 1: Parsing procurement ticket...');

    const parserOutput = await runParserAgent(ticketText, {
      ...context,
      request_id: pipelineState.request_id,
    });

    mergeAgentStates(pipelineState, parserOutput);
    emit({
      parsed_requirement: parserOutput.parsed_requirement,
      budget_validation: parserOutput.budget_validation,
      request_id: parserOutput.request_id,
      progress_pct: 20,
    });

    // Check for hard budget rejections
    if (parserOutput.budget_validation?.validation_status === 'rejected') {
      emit({ status: 'failed', progress_pct: 20, errors: ['Budget validation rejected the request.'] });
      return pipelineState;
    }

    // Determine HITL requirement
    const approvalTier = parserOutput.budget_validation?.approval_tier_required;
    const hitlRequired = ['vp', 'cfo'].includes(approvalTier);

    // ── STAGE 2: VENDOR SOURCING (Agents 2, 2A, 2B) ──────
    emit({ status: 'sourcing', progress_pct: 25 });
    console.log('[Coordinator] Stage 2: Sourcing and screening vendors...');

    const sourcingOutput = await runSourcingAgent(parserOutput.parsed_requirement, context);
    mergeAgentStates(pipelineState, sourcingOutput);
    emit({
      vendor_profiles: sourcingOutput.vendor_profiles,
      qualified_vendors: sourcingOutput.qualified_vendors,
      sanctions_results: sourcingOutput.sanctions_results,
      progress_pct: 40,
    });

    if (sourcingOutput.qualified_vendors.length === 0) {
      emit({ status: 'failed', errors: ['No qualified vendors passed sanctions screening.'] });
      return pipelineState;
    }

    // ── STAGE 3: NEGOTIATION (Agents 3, 3A, 3B) ──────────
    emit({ status: 'negotiating', progress_pct: 45 });
    console.log('[Coordinator] Stage 3: Running negotiation engine...');

    const negotiationOutput = await runNegotiationAgent(
      parserOutput.parsed_requirement,
      sourcingOutput,
      context
    );
    mergeAgentStates(pipelineState, negotiationOutput);
    emit({
      negotiation_strategy: negotiationOutput.negotiation_strategy,
      negotiation_transcript: negotiationOutput.negotiation_transcript,
      final_price: negotiationOutput.final_price,
      target_vendor: negotiationOutput.target_vendor,
      savings_amount: negotiationOutput.savings_amount,
      savings_pct: negotiationOutput.savings_pct,
      progress_pct: 65,
    });

    // ── STAGE 4: COMPLIANCE (Agents 4, 4A, 4B) ───────────
    emit({ status: 'compliance_check', progress_pct: 68 });
    console.log('[Coordinator] Stage 4: Running compliance and fraud checks...');

    const complianceOutput = await runComplianceAgent(
      parserOutput.parsed_requirement,
      negotiationOutput,
      sourcingOutput,
      parserOutput.budget_validation,
      context
    );
    mergeAgentStates(pipelineState, complianceOutput);
    emit({
      fraud_analysis: complianceOutput.fraud_analysis,
      policy_validation: complianceOutput.policy_validation,
      compliance_score: complianceOutput.compliance_score,
      compliance_status: complianceOutput.compliance_status,
      progress_pct: 82,
    });

    // ── STAGE 5: AUDIT COMPILATION (Agents 5, 5A, 5B) ───
    emit({ status: 'audit', progress_pct: 84 });
    console.log('[Coordinator] Stage 5: Compiling audit dossier...');

    const auditOutput = await runAuditAgent({
      ...pipelineState,
      pipeline_run_id: pipelineState.pipeline_run_id,
      raw_ticket: ticketText,
    }, context);

    mergeAgentStates(pipelineState, auditOutput);
    emit({
      audit_dossier: auditOutput.dossier,
      sha256_hash: auditOutput.sha256_hash,
      dossier_id: auditOutput.dossier_id,
      progress_pct: 95,
    });

    // ── STAGE 6: COORDINATOR FINAL ASSESSMENT ────────────
    console.log('[Coordinator] Stage 6: Final coordinator assessment...');

    // Update request status
    await supabaseAdmin
      .from('procurement_requests')
      .update({ status: hitlRequired ? 'awaiting_approval' : 'approved' })
      .eq('id', pipelineState.request_id);

    // Finalize
    pipelineState.agent_states.coordinator = {
      status: 'complete',
      completed_at: new Date().toISOString(),
    };

    emit({
      status: hitlRequired ? 'awaiting_approval' : 'complete',
      hitl_required: hitlRequired,
      hitl_tier: approvalTier,
      completed_at: new Date().toISOString(),
      progress_pct: 100,
    });

    console.log(`\n[Coordinator] ✅ Pipeline complete. Status: ${pipelineState.status}`);
    console.log(`[Coordinator] 📊 Compliance Score: ${pipelineState.compliance_score}%`);
    console.log(`[Coordinator] 💰 Final Price: $${pipelineState.final_price} (Savings: ${pipelineState.savings_pct}%)`);
    console.log('[Coordinator] ═══════════════════════════════════════════\n');

  } catch (err) {
    console.error('[Coordinator] Pipeline execution error:', err.message, err.stack);
    emit({
      status: 'failed',
      errors: [...(pipelineState.errors || []), err.message],
      completed_at: new Date().toISOString(),
    });
  }

  pipelineRegistry.delete(pipelineState.pipeline_run_id);
  return pipelineState;
}

// ─────────────────────────────────────────────
// CFO HITL APPROVAL & ERP COMMIT
// ─────────────────────────────────────────────

/**
 * Process CFO Human-In-The-Loop approval and commit to ERP.
 */
async function processApproval(pipelineRunId, approverId, decision, notes) {
  console.log(`[Coordinator] Processing ${decision} by approver ${approverId} for run ${pipelineRunId}`);

  if (decision === 'approved') {
    // Commit to ERP (update database as the simulated ERP commit)
    await supabaseAdmin
      .from('procurement_pipeline_runs')
      .update({
        status: 'erp_committed',
        approved_by: approverId,
        approved_at: new Date().toISOString(),
        erp_committed: true,
      })
      .eq('id', pipelineRunId);

    // Update linked procurement request
    const { data: run } = await supabaseAdmin
      .from('procurement_pipeline_runs')
      .select('request_id')
      .eq('id', pipelineRunId)
      .single();

    if (run?.request_id) {
      await supabaseAdmin
        .from('procurement_requests')
        .update({ status: 'approved' })
        .eq('id', run.request_id);
    }

    return {
      success: true,
      message: 'Purchase order approved and committed to ERP.',
      erp_reference: `PO-${Date.now()}-${pipelineRunId.slice(0, 8).toUpperCase()}`,
      committed_at: new Date().toISOString(),
    };
  } else {
    await supabaseAdmin
      .from('procurement_pipeline_runs')
      .update({ status: 'rejected', approved_by: approverId, approved_at: new Date().toISOString() })
      .eq('id', pipelineRunId);

    return {
      success: true,
      message: 'Purchase order rejected.',
      rejection_notes: notes,
      rejected_at: new Date().toISOString(),
    };
  }
}

/**
 * Get live pipeline state (for polling fallback).
 */
function getPipelineState(pipelineRunId) {
  return pipelineRegistry.get(pipelineRunId) || null;
}

module.exports = { runFullPipeline, processApproval, getPipelineState, createPipelineState };
