import React from 'react';
import { CheckCircle2, Circle, Loader2, XCircle, ChevronRight, Bot, Cpu } from 'lucide-react';

// Agent hierarchy definition
const AGENT_HIERARCHY = [
  {
    id: 'coordinator',
    label: 'Executive Coordinator',
    number: '6',
    description: 'Orchestrates all agents, manages HITL',
    color: 'from-violet-500 to-purple-600',
    glowColor: 'rgba(139,92,246,0.4)',
    isCoordinator: true,
  },
  {
    id: 'parser_agent',
    label: 'Requirement Parser',
    number: '1',
    description: 'Ingests & parses procurement tickets',
    color: 'from-blue-500 to-brand-600',
    glowColor: 'rgba(99,102,241,0.4)',
    subAgents: [
      { id: 'spec_extractor', label: 'Spec Extractor', number: '1A', description: 'Extracts technical specs & budget' },
      { id: 'budget_validator', label: 'Budget Validator', number: '1B', description: 'Validates budget & cost-center' },
    ],
  },
  {
    id: 'sourcing_agent',
    label: 'Vendor Sourcing',
    number: '2',
    description: 'Identifies & qualifies vendors',
    color: 'from-cyan-500 to-teal-600',
    glowColor: 'rgba(20,184,166,0.4)',
    subAgents: [
      { id: 'vendor_profiler', label: 'Historical Profiler', number: '2A', description: 'Queries supplier performance DB' },
      { id: 'sanctions_screener', label: 'Sanctions Screener', number: '2B', description: 'Screens global watchlists' },
    ],
  },
  {
    id: 'negotiation_agent',
    label: 'Negotiation Agent',
    number: '3',
    description: 'Multi-round vendor price negotiation',
    color: 'from-amber-500 to-orange-600',
    glowColor: 'rgba(245,158,11,0.4)',
    subAgents: [
      { id: 'game_theory', label: 'Game Theory Engine', number: '3A', description: 'ZOPA & counter-offer strategy' },
      { id: 'email_drafter', label: 'Email Drafter', number: '3B', description: 'Multi-turn negotiation emails' },
    ],
  },
  {
    id: 'compliance_agent',
    label: 'Compliance Scanner',
    number: '4',
    description: 'FCPA, GDPR & fraud detection',
    color: 'from-red-500 to-rose-600',
    glowColor: 'rgba(239,68,68,0.4)',
    subAgents: [
      { id: 'fraud_detector', label: 'Fraud Detector', number: '4A', description: 'Invoice & split-purchase fraud' },
      { id: 'policy_validator', label: 'Policy Validator', number: '4B', description: 'Regulatory & corporate policy' },
    ],
  },
  {
    id: 'audit_agent',
    label: 'Audit Compiler',
    number: '5',
    description: 'Cryptographic audit dossier',
    color: 'from-emerald-500 to-green-600',
    glowColor: 'rgba(16,185,129,0.4)',
    subAgents: [
      { id: 'lineage_builder', label: 'Lineage Builder', number: '5A', description: 'Collates agent execution logs' },
      { id: 'crypto_proof', label: 'Crypto Proof', number: '5B', description: 'SHA-256 hash & PDF dossier' },
    ],
  },
];

function StatusDot({ status }) {
  if (status === 'running') {
    return <span className="w-2 h-2 rounded-full bg-brand-400 animate-pulse shadow-glow-sm" />;
  }
  if (status === 'complete') {
    return <CheckCircle2 className="w-3.5 h-3.5 text-success-400" />;
  }
  if (status === 'error') {
    return <XCircle className="w-3.5 h-3.5 text-danger-400" />;
  }
  return <span className="w-2 h-2 rounded-full bg-slate-600" />;
}

function StatusBadge({ status }) {
  const classes = {
    idle: 'badge-idle',
    running: 'badge-running',
    complete: 'badge-complete',
    error: 'badge-error',
    skipped: 'badge-idle',
  };

  const labels = {
    idle: 'Idle',
    running: 'Running',
    complete: 'Done',
    error: 'Error',
    skipped: 'Skipped',
  };

  return (
    <span className={classes[status] || 'badge-idle'}>
      <StatusDot status={status} />
      {labels[status] || status}
    </span>
  );
}

function SubAgentRow({ subAgent, state }) {
  const status = state?.status || 'idle';
  return (
    <div className={`flex items-center gap-3 p-2.5 rounded-lg border transition-all duration-300 ${
      status === 'running' ? 'bg-brand-600/10 border-brand-500/30' :
      status === 'complete' ? 'bg-success-500/5 border-success-500/20' :
      status === 'error' ? 'bg-danger-500/5 border-danger-500/20' :
      'bg-surface-700/30 border-surface-600/30'
    }`}>
      <div className="flex items-center justify-center w-6 h-6 rounded bg-surface-600/50 text-xs font-bold text-slate-400 font-mono flex-shrink-0">
        {subAgent.number}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-medium text-slate-300 truncate">{subAgent.label}</div>
        <div className="text-xs text-slate-500 truncate">{subAgent.description}</div>
      </div>
      <StatusBadge status={status} />
    </div>
  );
}

function AgentCard({ agent, agentStates }) {
  const state = agentStates[agent.id] || { status: 'idle' };
  const status = state.status;

  const isActive = status === 'running';
  const isDone = status === 'complete';

  return (
    <div className={`glass-card p-4 transition-all duration-500 ${
      isActive ? 'border-brand-500/50 shadow-glow-sm ring-1 ring-brand-500/20' :
      isDone ? 'border-success-500/30' :
      'border-surface-600/30'
    }`}>
      {/* Agent header */}
      <div className="flex items-center gap-3 mb-3">
        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${agent.color} flex items-center justify-center shadow-card flex-shrink-0 ${isActive ? 'animate-pulse-slow' : ''}`}>
          <span className="text-sm font-bold text-white">{agent.number}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white truncate">{agent.label}</span>
          </div>
          <div className="text-xs text-slate-500 truncate">{agent.description}</div>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* Sub-agents */}
      {agent.subAgents && (
        <div className="space-y-1.5 mt-3 pt-3 border-t border-surface-600/30">
          {agent.subAgents.map(sub => (
            <SubAgentRow key={sub.id} subAgent={sub} state={agentStates[sub.id]} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function AgentMatrix({ agentStates = {}, pipelineStatus = 'idle', progressPct = 0 }) {
  const coordinatorAgent = AGENT_HIERARCHY[0];
  const supervisorAgents = AGENT_HIERARCHY.slice(1);

  const totalAgents = 16; // 6 supervisors + 6 sub-agents + coordinator + sub-agents
  const completedAgents = Object.values(agentStates).filter(s => s?.status === 'complete').length;
  const runningAgents = Object.values(agentStates).filter(s => s?.status === 'running').length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="section-header mb-0">
          <Bot className="w-4 h-4 text-brand-400" />
          12-Agent Execution Matrix
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-success-400" />
            {completedAgents}/{totalAgents} complete
          </div>
          {runningAgents > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-brand-400">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {runningAgents} active
            </div>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="progress-bar mb-4">
        <div className="progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Coordinator Agent — spans full width */}
      <div className={`glass-card p-4 mb-4 transition-all duration-500 border-gradient ${
        (agentStates.coordinator?.status === 'running') ? 'border-violet-500/50 shadow-glow-sm' : 'border-surface-600/30'
      }`}>
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${coordinatorAgent.color} flex items-center justify-center shadow-card flex-shrink-0`}>
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">{coordinatorAgent.label}</span>
              <span className="text-xs font-mono text-slate-500">Agent 6</span>
            </div>
            <div className="text-xs text-slate-400">{coordinatorAgent.description}</div>
            <div className="text-xs text-slate-500 mt-0.5">
              Pipeline status: <span className="text-brand-400 font-medium capitalize">{pipelineStatus}</span>
            </div>
          </div>
          <StatusBadge status={agentStates.coordinator?.status || 'idle'} />
        </div>
      </div>

      {/* Connector line */}
      <div className="flex items-center justify-center mb-4">
        <div className="w-px h-4 bg-gradient-to-b from-violet-500/50 to-brand-500/20" />
      </div>

      {/* 5 Supervisor Agents Grid */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        <div className="grid grid-cols-1 gap-3">
          {supervisorAgents.map((agent) => (
            <AgentCard key={agent.id} agent={agent} agentStates={agentStates} />
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 pt-3 border-t border-surface-600/30 flex items-center gap-4 flex-wrap">
        {[
          { status: 'idle', label: 'Idle' },
          { status: 'running', label: 'Running' },
          { status: 'complete', label: 'Complete' },
          { status: 'error', label: 'Error' },
        ].map(({ status, label }) => (
          <div key={status} className="flex items-center gap-1.5 text-xs text-slate-500">
            <StatusDot status={status} />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}
