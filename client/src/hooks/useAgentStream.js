/**
 * useAgentStream Hook
 * ProcureGuard AI — Real-time pipeline state management
 *
 * Manages SSE connection to the 12-agent pipeline and provides
 * reactive state for all UI components.
 */

import { useState, useCallback, useRef } from 'react';
import { createPipelineStream } from '../api/client';

const INITIAL_AGENT_STATES = {
  coordinator: { status: 'idle' },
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
};

export function useAgentStream() {
  const [pipelineState, setPipelineState] = useState({
    isRunning: false,
    isComplete: false,
    error: null,
    pipeline_run_id: null,
    status: 'idle',
    progress_pct: 0,
    agent_states: INITIAL_AGENT_STATES,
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
    hitl_required: false,
    hitl_token: null,
    hitl_tier: null,
  });

  const streamControllerRef = useRef(null);

  const startPipeline = useCallback((requestId) => {
    // Reset state
    setPipelineState(prev => ({
      ...prev,
      isRunning: true,
      isComplete: false,
      error: null,
      status: 'initializing',
      progress_pct: 0,
      agent_states: INITIAL_AGENT_STATES,
    }));

    const controller = createPipelineStream(
      requestId,
      // onMessage
      (data) => {
        setPipelineState(prev => ({
          ...prev,
          ...data,
          isRunning: true,
          agent_states: {
            ...prev.agent_states,
            ...(data.agent_states || {}),
          },
        }));
      },
      // onError
      (errMsg) => {
        setPipelineState(prev => ({
          ...prev,
          isRunning: false,
          error: errMsg,
          status: 'failed',
        }));
      },
      // onComplete
      () => {
        setPipelineState(prev => ({
          ...prev,
          isRunning: false,
          isComplete: true,
        }));
      }
    );

    streamControllerRef.current = controller;
  }, []);

  const cancelPipeline = useCallback(() => {
    if (streamControllerRef.current) {
      streamControllerRef.current.abort();
      streamControllerRef.current = null;
    }
    setPipelineState(prev => ({ ...prev, isRunning: false, status: 'cancelled' }));
  }, []);

  const resetPipeline = useCallback(() => {
    if (streamControllerRef.current) {
      streamControllerRef.current.abort();
      streamControllerRef.current = null;
    }
    setPipelineState({
      isRunning: false,
      isComplete: false,
      error: null,
      pipeline_run_id: null,
      status: 'idle',
      progress_pct: 0,
      agent_states: INITIAL_AGENT_STATES,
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
      hitl_required: false,
      hitl_token: null,
      hitl_tier: null,
    });
  }, []);

  return {
    pipelineState,
    startPipeline,
    cancelPipeline,
    resetPipeline,
  };
}

export default useAgentStream;
