/**
 * Agent 5: Evidence & Audit Compiler Agent
 * Sub-Agent 5A: Lineage & Transcript Builder
 * Sub-Agent 5B: Cryptographic Proof & Dossier Generator
 *
 * ProcureGuard AI — Audit Intelligence Layer
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const { createAuditRecord, sha256Hash } = require('../utils/crypto');
const { supabaseAdmin } = require('../db/supabase');
const { v4: uuidv4 } = require('uuid');

const LINEAGE_SCHEMA = {
  type: 'object',
  properties: {
    procurement_id: { type: 'string' },
    timeline: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          timestamp: { type: 'string' },
          agent: { type: 'string' },
          action: { type: 'string' },
          input_summary: { type: 'string' },
          output_summary: { type: 'string' },
          status: { type: 'string', enum: ['success', 'warning', 'error'] },
          key_findings: { type: 'array', items: { type: 'string' } },
        },
        required: ['agent', 'action', 'status'],
      },
    },
    key_decisions: { type: 'array', items: { type: 'string' } },
    risk_timeline: { type: 'string' },
    data_completeness_score: { type: 'number' },
    gaps_identified: { type: 'array', items: { type: 'string' } },
  },
  required: ['timeline', 'key_decisions'],
};

const DOSSIER_SCHEMA = {
  type: 'object',
  properties: {
    executive_summary: { type: 'string' },
    risk_level: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
    compliance_score: { type: 'number' },
    sections: {
      type: 'object',
      properties: {
        executive_summary: { type: 'string' },
        risk_assessment: { type: 'string' },
        compliance_certification: { type: 'string' },
        agent_execution_log: { type: 'string' },
        approval_chain: { type: 'string' },
        financial_summary: { type: 'string' },
      },
    },
    key_findings: { type: 'array', items: { type: 'string' } },
    recommendations: { type: 'array', items: { type: 'string' } },
    regulatory_certifications: { type: 'array', items: { type: 'string' } },
    is_suitable_for_external_audit: { type: 'boolean' },
  },
  required: ['executive_summary', 'risk_level', 'compliance_score', 'sections'],
};

// ─────────────────────────────────────────────
// SUB-AGENT 5A: Lineage & Transcript Builder
// ─────────────────────────────────────────────

async function runLineageBuilder(pipelineData) {
  console.log('[Sub-Agent 5A] Building Audit Lineage...');
  const startTime = Date.now();

  const {
    request_id,
    raw_ticket,
    parsed_requirement,
    budget_validation,
    vendor_profiles,
    sanctions_results,
    negotiation_strategy,
    negotiation_transcript,
    fraud_analysis,
    policy_validation,
    compliance_score,
    agent_states,
  } = pipelineData;

  const userPrompt = `Build a comprehensive audit lineage document for this procurement pipeline execution.

PROCUREMENT ID: ${request_id}
ORIGINAL TICKET: ${raw_ticket?.slice(0, 500)}...

AGENT EXECUTION SUMMARY:
1. Parser Agent: ${parsed_requirement ? 'Successfully parsed' : 'Failed'} - Item: ${parsed_requirement?.item_name}, Budget: $${parsed_requirement?.total_budget}
2. Budget Validator: Status: ${budget_validation?.validation_status} - Approval required: ${budget_validation?.approval_tier_required}
3. Vendor Sourcing: ${vendor_profiles?.length || 0} vendors profiled, ${sanctions_results?.filter(s => s.clearance_status === 'cleared')?.length || 0} cleared
4. Negotiation: Strategy computed, ${negotiation_transcript?.length || 0} rounds conducted
5. Compliance Check: Score ${compliance_score}%, Anomalies: ${fraud_analysis?.findings?.length || 0} found
6. Policy Validation: ${policy_validation?.checks?.filter(c => c.status === 'pass')?.length || 0}/${policy_validation?.checks?.length || 0} checks passed

AGENT EXECUTION TIMES:
${JSON.stringify(agent_states || {}, null, 2)}

Build a chronological audit timeline with clear documentation of each agent's role, inputs, outputs, and findings.
Identify any gaps in the audit trail and note data completeness.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.LINEAGE_BUILDER,
    userPrompt,
    responseSchema: LINEAGE_SCHEMA,
    temperature: 0.2,
  });

  result.procurement_id = request_id || uuidv4();

  // Enrich timeline with actual agent state timestamps
  if (agent_states) {
    for (const [agentKey, state] of Object.entries(agent_states)) {
      const existing = result.timeline?.find(t => t.agent.toLowerCase().includes(agentKey.split('_')[0]));
      if (!existing && state.status === 'complete') {
        result.timeline = result.timeline || [];
        result.timeline.push({
          timestamp: state.completed_at || new Date().toISOString(),
          agent: agentKey,
          action: 'Completed execution',
          input_summary: 'Pipeline data',
          output_summary: 'Task completed successfully',
          status: 'success',
          key_findings: [],
        });
      }
    }
  }

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 5A] Lineage built in ${duration}ms. ${result.timeline?.length || 0} timeline events.`);

  return {
    agent: 'lineage_builder',
    sub_agent_id: '5A',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUB-AGENT 5B: Cryptographic Proof & Dossier Generator
// ─────────────────────────────────────────────

async function runCryptoProof(lineageData, pipelineData) {
  console.log('[Sub-Agent 5B] Generating Cryptographic Proof & Dossier...');
  const startTime = Date.now();

  // Compute SHA-256 hash of the entire audit trail
  const auditPayload = {
    lineage: lineageData,
    pipeline_summary: {
      request_id: pipelineData.request_id,
      item: pipelineData.parsed_requirement?.item_name,
      final_price: pipelineData.final_price,
      selected_vendor: pipelineData.target_vendor,
      compliance_score: pipelineData.compliance_score,
    },
  };

  const auditRecord = createAuditRecord(auditPayload);

  const userPrompt = `Generate a professional, comprehensive audit dossier for external regulatory review.

AUDIT LINEAGE SUMMARY:
- Events: ${lineageData.timeline?.length || 0}
- Key Decisions: ${(lineageData.key_decisions || []).join('; ')}
- Data Completeness: ${lineageData.data_completeness_score || 85}%

PROCUREMENT DETAILS:
- Item: ${pipelineData.parsed_requirement?.item_name}
- Final Price: $${pipelineData.final_price || pipelineData.parsed_requirement?.total_budget}
- Selected Vendor: ${pipelineData.target_vendor || 'Pending'}
- Compliance Score: ${pipelineData.compliance_score}%
- Risk Level: ${pipelineData.compliance_score >= 80 ? 'Low' : pipelineData.compliance_score >= 60 ? 'Medium' : 'High'}

FRAUD FINDINGS: ${pipelineData.fraud_analysis?.findings?.length || 0} anomalies detected
POLICY STATUS: ${(pipelineData.policy_validation?.checks || []).filter(c => c.status === 'fail').length} policy failures

CRYPTOGRAPHIC PROOF:
- SHA-256 Hash: ${auditRecord.hash}
- Fingerprint: ${auditRecord.fingerprint}
- Signed At: ${auditRecord.timestamp}

Compose all 6 dossier sections: executive summary, risk assessment, compliance certification, 
agent execution log, approval chain, and financial summary.
The dossier must be suitable for external audit and regulatory submission.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.CRYPTO_PROOF,
    userPrompt,
    responseSchema: DOSSIER_SCHEMA,
    temperature: 0.3,
  });

  // Attach cryptographic metadata
  result.sha256_hash = auditRecord.hash;
  result.fingerprint = auditRecord.fingerprint;
  result.hmac = auditRecord.hmac;
  result.signed_at = auditRecord.timestamp;
  result.algorithm = 'SHA-256';
  result.is_tamper_evident = true;

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 5B] Dossier generated in ${duration}ms. Hash: ${auditRecord.fingerprint}`);

  return {
    agent: 'crypto_proof',
    sub_agent_id: '5B',
    result,
    sha256_hash: auditRecord.hash,
    fingerprint: auditRecord.fingerprint,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUPERVISOR: Audit Agent (Agent 5)
// ─────────────────────────────────────────────

async function runAuditAgent(pipelineData, context = {}) {
  console.log('[Agent 5] Audit Compiler Agent initializing...');
  const agentStart = Date.now();

  const agentState = {
    audit_agent: { status: 'running', started_at: new Date().toISOString() },
    lineage_builder: { status: 'running', started_at: new Date().toISOString() },
    crypto_proof: { status: 'idle' },
  };

  // Run Sub-Agent 5A
  const lineageResult = await runLineageBuilder(pipelineData);
  agentState.lineage_builder = { status: 'complete', completed_at: new Date().toISOString() };

  // Run Sub-Agent 5B
  agentState.crypto_proof = { status: 'running', started_at: new Date().toISOString() };
  const cryptoResult = await runCryptoProof(lineageResult.result, pipelineData);
  agentState.crypto_proof = { status: 'complete', completed_at: new Date().toISOString() };

  // Persist audit dossier to DB
  const dossierId = uuidv4();
  try {
    await supabaseAdmin.from('audit_dossiers').insert({
      id: dossierId,
      pipeline_run_id: pipelineData.pipeline_run_id,
      request_id: pipelineData.request_id,
      sha256_hash: cryptoResult.sha256_hash,
      lineage: lineageResult.result,
      compliance_report: {
        ...cryptoResult.result,
        compliance_score: pipelineData.compliance_score,
      },
    });
  } catch (dbErr) {
    console.warn('[Agent 5] DB insert skipped:', dbErr.message);
  }

  agentState.audit_agent = { status: 'complete', completed_at: new Date().toISOString() };
  const totalDuration = Date.now() - agentStart;
  console.log(`[Agent 5] Audit Agent complete. Dossier ID: ${dossierId} in ${totalDuration}ms`);

  return {
    agent: 'audit_agent',
    agent_id: '5',
    dossier_id: dossierId,
    lineage: lineageResult.result,
    dossier: cryptoResult.result,
    sha256_hash: cryptoResult.sha256_hash,
    fingerprint: cryptoResult.fingerprint,
    agent_states: agentState,
    sub_agent_outputs: { '5A': lineageResult, '5B': cryptoResult },
    total_duration_ms: totalDuration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { runAuditAgent, runLineageBuilder, runCryptoProof };
