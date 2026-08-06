import React, { useState, useEffect, useRef } from 'react';
import { Shield, TrendingUp, DollarSign, CheckSquare, AlertTriangle, User, RefreshCw, CheckCircle2, XCircle, Loader2, Key, ChevronDown, Building2, Briefcase, Mail } from 'lucide-react';
import { useAuth } from '../App';
import { dashboardAPI, procurementAPI } from '../api/client';
import { useAgentStream } from '../hooks/useAgentStream';
import AgentMatrix from '../components/AgentMatrix';
import ConsoleInput from '../components/ConsoleInput';
import NegotiationTerminal from '../components/NegotiationTerminal';
import ComplianceHUD from '../components/ComplianceHUD';
import AuditDossier from '../components/AuditDossier';

function MetricCard({ icon: Icon, label, value, sub, color = 'text-brand-400', trend }) {
  return (
    <div className="metric-card group glass-card-hover">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
      <div className={`text-2xl font-black ${color}`}>{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

function HITLApprovalPanel({ pipelineState, onApproval }) {
  const [isApproving, setIsApproving] = useState(false);
  const [notes, setNotes] = useState('');
  const [result, setResult] = useState(null);

  const handleApproval = async (decision) => {
    if (!pipelineState.hitl_token || !pipelineState.pipeline_run_id) return;
    setIsApproving(true);
    try {
      const { data } = await procurementAPI.approve({
        pipeline_run_id: pipelineState.pipeline_run_id,
        approver_role: pipelineState.hitl_tier || 'cfo',
        decision,
        notes,
        hitl_token: pipelineState.hitl_token,
      });
      setResult({ decision, ...data.data });
      onApproval?.(decision);
    } catch (err) {
      setResult({ error: err.response?.data?.error || 'Approval failed.' });
    } finally {
      setIsApproving(false);
    }
  };

  if (result) {
    return (
      <div className={`p-4 rounded-xl border ${result.error ? 'bg-danger-500/10 border-danger-500/30' : 'bg-success-500/10 border-success-500/30'}`}>
        {result.error ? (
          <div className="flex items-center gap-2 text-danger-400"><XCircle className="w-5 h-5" />{result.error}</div>
        ) : (
          <div className="flex items-center gap-2 text-success-400">
            <CheckCircle2 className="w-5 h-5" />
            {result.message}
            {result.erp_reference && <span className="ml-2 font-mono text-xs bg-surface-700 px-2 py-0.5 rounded">{result.erp_reference}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="glass-card p-4 border-warning-500/30 bg-warning-500/5">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 rounded-xl bg-warning-500/20 border border-warning-500/30 flex items-center justify-center">
          <Key className="w-5 h-5 text-warning-400" />
        </div>
        <div>
          <div className="text-sm font-bold text-warning-400">HITL Approval Required</div>
          <div className="text-xs text-slate-500">{pipelineState.hitl_tier?.toUpperCase()} sign-off needed before ERP commit</div>
        </div>
      </div>
      <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Approval notes (optional)..."
        className="textarea-field mb-3" rows={2} />
      <div className="flex gap-2">
        <button onClick={() => handleApproval('rejected')} disabled={isApproving}
          className="btn-danger flex items-center gap-2 flex-1 justify-center text-sm">
          <XCircle className="w-4 h-4" />Reject
        </button>
        <button onClick={() => handleApproval('approved')} disabled={isApproving}
          className="btn-primary flex items-center gap-2 flex-1 justify-center text-sm">
          {isApproving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          Approve & Commit to ERP
        </button>
      </div>
    </div>
  );
}

function ProfilePanel({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handleClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const name = user?.email?.split('@')[0] || 'Guest';
  const role = user?.role?.replace(/_/g, ' ') || 'User';
  const dept = user?.department || 'Enterprise';
  const initials = name.slice(0, 2).toUpperCase();

  return (
    <div className="relative" ref={ref}>
      <button
        id="profile-btn"
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-surface-800/60 border border-surface-600/40 hover:border-brand-500/40 hover:bg-surface-700/60 transition-all duration-200"
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shadow-glow-sm">
          {initials}
        </div>
        <div className="hidden md:block text-left">
          <div className="text-xs font-semibold text-white leading-none capitalize">{name}</div>
          <div className="text-xs text-slate-500 capitalize">{role}</div>
        </div>
        <ChevronDown className={`w-3.5 h-3.5 text-slate-500 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 glass-card border border-surface-600/60 rounded-2xl p-4 shadow-2xl z-50 animate-fade-in">
          {/* Avatar + name */}
          <div className="flex items-center gap-3 mb-4 pb-4 border-b border-surface-600/40">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center text-white text-lg font-bold shadow-glow-sm flex-shrink-0">
              {initials}
            </div>
            <div>
              <div className="text-sm font-bold text-white capitalize">{name}</div>
              <div className="text-xs text-brand-400 capitalize font-medium">{role}</div>
            </div>
          </div>

          {/* Profile details */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-surface-700 flex items-center justify-center flex-shrink-0">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Email</div>
                <div className="text-xs text-white font-medium truncate">{user?.email}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-surface-700 flex items-center justify-center flex-shrink-0">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Department</div>
                <div className="text-xs text-white font-medium">{dept}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-surface-700 flex items-center justify-center flex-shrink-0">
                <Briefcase className="w-3.5 h-3.5 text-slate-400" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Role</div>
                <div className="text-xs text-white font-medium capitalize">{role}</div>
              </div>
            </div>
          </div>

          {/* Status badge */}
          <div className="mt-4 pt-4 border-t border-surface-600/40">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-success-400 animate-pulse" />
              <span className="text-xs text-success-400 font-medium">System Active</span>
              <span className="ml-auto text-xs text-slate-500">12-Agent Engine</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Dashboard() {

  const { user, logout } = useAuth();
  const { pipelineState, startPipeline, resetPipeline } = useAgentStream();
  const [metrics, setMetrics] = useState(null);
  const [activePanel, setActivePanel] = useState('console');

  useEffect(() => {
    fetchMetrics();
  }, []);

  useEffect(() => {
    if (pipelineState.status === 'negotiating') setActivePanel('negotiation');
    if (pipelineState.status === 'compliance_check') setActivePanel('compliance');
    if (pipelineState.status === 'audit') setActivePanel('audit');
    if (pipelineState.isComplete) fetchMetrics();
  }, [pipelineState.status, pipelineState.isComplete]);

  const fetchMetrics = async () => {
    try {
      const { data } = await dashboardAPI.getMetrics();
      setMetrics(data.data);
    } catch (err) {
      console.warn('Metrics fetch failed:', err.message);
    }
  };

  const handlePipelineStart = (requestId) => {
    startPipeline(requestId);
    setActivePanel('agents');
  };

  const panels = [
    { id: 'console', label: 'Console', shortLabel: 'Input' },
    { id: 'agents', label: '12-Agent Matrix', shortLabel: 'Agents' },
    { id: 'negotiation', label: 'Negotiation', shortLabel: 'Negot.' },
    { id: 'compliance', label: 'Compliance HUD', shortLabel: 'Comply' },
    { id: 'audit', label: 'Audit Dossier', shortLabel: 'Audit' },
  ];

  return (
    <div className="min-h-screen bg-surface-900 bg-grid flex flex-col">
      {/* Background glows */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-0">
        <div className="absolute top-0 left-1/4 w-[600px] h-[300px] bg-brand-600/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-[400px] h-[300px] bg-purple-600/5 rounded-full blur-3xl" />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 border-b border-surface-600/50 bg-surface-900/80 backdrop-blur-sm sticky top-0">
        <div className="max-w-[1800px] mx-auto px-6 py-3 flex items-center gap-4">
          {/* Logo */}
          <div className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-9 h-9 bg-gradient-to-br from-brand-500 to-purple-600 rounded-xl flex items-center justify-center shadow-glow-sm">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-none">ProcureGuard <span className="text-gradient">AI</span></div>
              <div className="text-xs text-slate-500">12-Agent Engine</div>
            </div>
          </div>

          {/* Pipeline progress */}
          {pipelineState.isRunning && (
            <div className="flex-1 max-w-xs mx-6">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-brand-400 flex items-center gap-1">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Pipeline running
                </span>
                <span className="text-xs text-slate-400">{pipelineState.progress_pct}%</span>
              </div>
              <div className="progress-bar"><div className="progress-fill" style={{ width: `${pipelineState.progress_pct}%` }} /></div>
            </div>
          )}

          <div className="flex-1" />

          {/* Metrics summary */}
          {metrics && (
            <div className="hidden xl:flex items-center gap-6 border-r border-surface-600/30 pr-6">
              {[
                { label: 'Spend YTD', value: `$${(metrics.total_spend_ytd / 1000).toFixed(0)}K`, color: 'text-white' },
                { label: 'Savings', value: `$${(metrics.savings_negotiated_ytd / 1000).toFixed(0)}K`, color: 'text-success-400' },
                { label: 'Compliance', value: `${metrics.compliance_score_avg}%`, color: 'text-brand-400' },
              ].map(m => (
                <div key={m.label} className="text-center">
                  <div className={`text-sm font-bold ${m.color}`}>{m.value}</div>
                  <div className="text-xs text-slate-500">{m.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Profile */}
          <ProfilePanel user={user} />
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 max-w-[1800px] mx-auto w-full px-4 py-4">
        {/* Metric Cards Row */}
        {metrics && (
          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3 mb-4">
            <MetricCard icon={DollarSign} label="Total Spend YTD" value={`$${(metrics.total_spend_ytd / 1000).toFixed(0)}K`} color="text-white" />
            <MetricCard icon={TrendingUp} label="Savings Negotiated" value={`$${(metrics.savings_negotiated_ytd / 1000).toFixed(0)}K`} sub={`${metrics.savings_pct_avg}% avg`} color="text-success-400" />
            <MetricCard icon={Shield} label="Compliance Score" value={`${metrics.compliance_score_avg}%`} color="text-brand-400" />
            <MetricCard icon={CheckSquare} label="Completed" value={metrics.completed_pipelines} sub="pipeline runs" color="text-emerald-400" />
            <MetricCard icon={AlertTriangle} label="Pending Approval" value={metrics.pending_approvals} color="text-warning-400" />
            <MetricCard icon={AlertTriangle} label="Flagged" value={metrics.flagged_transactions} color="text-danger-400" />
          </div>
        )}

        {/* HITL Approval Panel */}
        {pipelineState.hitl_required && pipelineState.hitl_token && !pipelineState.erp_committed && (
          <div className="mb-4">
            <HITLApprovalPanel pipelineState={pipelineState} onApproval={() => resetPipeline()} />
          </div>
        )}

        {/* Main 2-column layout */}
        <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-4">
          {/* Left: Agent Matrix (always visible) */}
          <div className="glass-card p-5 h-[calc(100vh-280px)] overflow-hidden">
            <AgentMatrix
              agentStates={pipelineState.agent_states}
              pipelineStatus={pipelineState.status}
              progressPct={pipelineState.progress_pct}
            />
          </div>

          {/* Right: Tabbed panels */}
          <div className="glass-card p-5 h-[calc(100vh-280px)] flex flex-col overflow-hidden">
            {/* Tab bar */}
            <div className="flex gap-1 mb-4 p-1 bg-surface-800/70 rounded-xl overflow-x-auto flex-shrink-0">
              {panels.map(panel => {
                const hasData = (
                  (panel.id === 'negotiation' && pipelineState.negotiation_transcript.length > 0) ||
                  (panel.id === 'compliance' && pipelineState.fraud_analysis) ||
                  (panel.id === 'audit' && pipelineState.audit_dossier) ||
                  panel.id === 'console' || panel.id === 'agents'
                );
                return (
                  <button key={panel.id} id={`tab-${panel.id}`} onClick={() => setActivePanel(panel.id)}
                    className={`flex-shrink-0 py-1.5 px-4 rounded-lg text-xs font-medium transition-all duration-200 whitespace-nowrap ${
                      activePanel === panel.id
                        ? 'bg-brand-600 text-white shadow-glow-sm'
                        : 'text-slate-400 hover:text-white hover:bg-surface-700'
                    }`}>
                    <span className="hidden sm:inline">{panel.label}</span>
                    <span className="sm:hidden">{panel.shortLabel}</span>
                    {hasData && panel.id !== 'console' && panel.id !== 'agents' && (
                      <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-success-400 align-middle" />
                    )}
                  </button>
                );
              })}

              {(pipelineState.isRunning || pipelineState.isComplete) && (
                <button onClick={resetPipeline} className="ml-auto flex-shrink-0 btn-ghost py-1 px-2 text-xs flex items-center gap-1">
                  <RefreshCw className="w-3.5 h-3.5" />New
                </button>
              )}
            </div>

            {/* Panel content */}
            <div className="flex-1 overflow-y-auto">
              {activePanel === 'console' && (
                <ConsoleInput
                  onParsed={(data) => {}}
                  onPipelineStart={handlePipelineStart}
                  isRunning={pipelineState.isRunning}
                />
              )}
              {activePanel === 'agents' && (
                <AgentMatrix
                  agentStates={pipelineState.agent_states}
                  pipelineStatus={pipelineState.status}
                  progressPct={pipelineState.progress_pct}
                />
              )}
              {activePanel === 'negotiation' && (
                <NegotiationTerminal
                  transcript={pipelineState.negotiation_transcript}
                  strategy={pipelineState.negotiation_strategy}
                  targetVendor={pipelineState.target_vendor}
                  finalPrice={pipelineState.final_price}
                  savingsPct={pipelineState.savings_pct}
                  isRunning={pipelineState.status === 'negotiating'}
                />
              )}
              {activePanel === 'compliance' && (
                <ComplianceHUD
                  complianceScore={pipelineState.compliance_score}
                  complianceStatus={pipelineState.compliance_status}
                  fraudAnalysis={pipelineState.fraud_analysis}
                  policyValidation={pipelineState.policy_validation}
                  isRunning={pipelineState.status === 'compliance_check'}
                />
              )}
              {activePanel === 'audit' && (
                <AuditDossier
                  currentDossier={pipelineState.audit_dossier}
                  currentHash={pipelineState.sha256_hash}
                  currentFingerprint={pipelineState.sha256_hash?.slice(0, 12).toUpperCase()}
                  dossierId={pipelineState.dossier_id}
                />
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
