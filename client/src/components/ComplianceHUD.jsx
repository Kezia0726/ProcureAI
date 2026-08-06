import React, { useEffect, useRef } from 'react';
import { ShieldCheck, AlertTriangle, XCircle, CheckCircle2, Activity } from 'lucide-react';

function ComplianceGauge({ score }) {
  const clamped = Math.min(100, Math.max(0, score || 0));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const color = clamped >= 80 ? '#10b981' : clamped >= 60 ? '#f59e0b' : '#ef4444';
  const label = clamped >= 80 ? 'Compliant' : clamped >= 60 ? 'Conditional' : 'Non-Compliant';

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-36 h-36">
        {/* Background ring */}
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 128 128">
          <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="12" />
          <circle
            cx="64" cy="64" r={radius}
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 1.2s ease-out, stroke 0.5s ease' }}
            filter={`drop-shadow(0 0 6px ${color})`}
          />
        </svg>
        {/* Center display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-black" style={{ color }}>{clamped}</span>
          <span className="text-xs text-slate-400 font-medium">/ 100</span>
        </div>
      </div>
      <div className="text-sm font-semibold mt-2" style={{ color }}>{label}</div>
    </div>
  );
}

function SeverityIcon({ severity }) {
  if (severity === 'Critical' || severity === 'High') return <XCircle className="w-4 h-4 text-danger-400 flex-shrink-0" />;
  if (severity === 'Medium') return <AlertTriangle className="w-4 h-4 text-warning-400 flex-shrink-0" />;
  return <AlertTriangle className="w-4 h-4 text-info-400 flex-shrink-0" />;
}

function PolicyStatusIcon({ status }) {
  if (status === 'pass') return <CheckCircle2 className="w-3.5 h-3.5 text-success-400 flex-shrink-0" />;
  if (status === 'fail') return <XCircle className="w-3.5 h-3.5 text-danger-400 flex-shrink-0" />;
  if (status === 'warning') return <AlertTriangle className="w-3.5 h-3.5 text-warning-400 flex-shrink-0" />;
  return <div className="w-3.5 h-3.5 rounded-full border border-slate-600 flex-shrink-0" />;
}

const CATEGORY_COLORS = {
  FCPA: 'bg-red-500/10 border-red-500/30 text-red-400',
  GDPR: 'bg-blue-500/10 border-blue-500/30 text-blue-400',
  Internal: 'bg-purple-500/10 border-purple-500/30 text-purple-400',
  AML: 'bg-amber-500/10 border-amber-500/30 text-amber-400',
  ESG: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400',
  Insurance: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400',
};

export default function ComplianceHUD({ complianceScore = 0, complianceStatus, fraudAnalysis, policyValidation, isRunning }) {
  const anomalies = fraudAnalysis?.findings || [];
  const checks = policyValidation?.checks || [];
  const blockers = policyValidation?.blockers || [];

  const criticalAnomalies = anomalies.filter(a => a.severity === 'Critical' || a.severity === 'High');
  const passedChecks = checks.filter(c => c.status === 'pass').length;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="section-header mb-0">
          <ShieldCheck className="w-4 h-4 text-success-400" />
          Risk & Compliance HUD
        </div>
        {isRunning && (
          <div className="flex items-center gap-1.5 text-xs text-brand-400">
            <Activity className="w-3.5 h-3.5 animate-pulse" />
            Scanning...
          </div>
        )}
      </div>

      {/* Compliance Score Gauge */}
      <div className="flex items-center justify-center py-4">
        <ComplianceGauge score={complianceScore} />
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="bg-surface-700/40 border border-surface-600/30 rounded-lg p-2.5 text-center">
          <div className="text-lg font-bold text-danger-400">{criticalAnomalies.length}</div>
          <div className="text-xs text-slate-500">Critical Flags</div>
        </div>
        <div className="bg-surface-700/40 border border-surface-600/30 rounded-lg p-2.5 text-center">
          <div className="text-lg font-bold text-success-400">{passedChecks}/{checks.length || '–'}</div>
          <div className="text-xs text-slate-500">Policy Checks</div>
        </div>
        <div className="bg-surface-700/40 border border-surface-600/30 rounded-lg p-2.5 text-center">
          <div className={`text-lg font-bold ${
            fraudAnalysis?.overall_fraud_risk === 'None' || fraudAnalysis?.overall_fraud_risk === 'Low' ? 'text-success-400' :
            fraudAnalysis?.overall_fraud_risk === 'Medium' ? 'text-warning-400' : 'text-danger-400'
          }`}>
            {fraudAnalysis?.overall_fraud_risk || '–'}
          </div>
          <div className="text-xs text-slate-500">Fraud Risk</div>
        </div>
      </div>

      {/* Blockers */}
      {blockers.length > 0 && (
        <div className="mb-3 p-3 bg-danger-500/10 border border-danger-500/30 rounded-xl">
          <div className="flex items-center gap-2 mb-2">
            <XCircle className="w-4 h-4 text-danger-400" />
            <span className="text-xs font-bold text-danger-400 uppercase tracking-wider">Compliance Blockers</span>
          </div>
          <div className="space-y-1">
            {blockers.map((b, i) => (
              <div key={i} className="text-xs text-danger-300">• {b}</div>
            ))}
          </div>
        </div>
      )}

      {/* Anomalies */}
      {anomalies.length > 0 && (
        <div className="mb-3">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Anomaly Alerts</div>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {anomalies.map((anomaly, i) => (
              <div key={i} className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs ${
                anomaly.severity === 'Critical' ? 'bg-danger-500/10 border-danger-500/30' :
                anomaly.severity === 'High' ? 'bg-danger-500/5 border-danger-500/20' :
                anomaly.severity === 'Medium' ? 'bg-warning-500/10 border-warning-500/30' :
                'bg-info-500/5 border-info-500/20'
              }`}>
                <SeverityIcon severity={anomaly.severity} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-white truncate">{anomaly.type}</div>
                  <div className="text-slate-400 mt-0.5">{anomaly.description}</div>
                </div>
                <span className={`text-xs px-1.5 py-0.5 rounded font-medium flex-shrink-0 ${
                  anomaly.severity === 'Critical' ? 'bg-danger-500/20 text-danger-400' :
                  anomaly.severity === 'High' ? 'bg-danger-500/10 text-danger-300' :
                  'bg-warning-500/10 text-warning-400'
                }`}>{anomaly.severity}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Policy Checks */}
      {checks.length > 0 && (
        <div className="flex-1 overflow-y-auto">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Policy Validation</div>
          <div className="space-y-1.5">
            {checks.map((check, i) => (
              <div key={i} className="flex items-center gap-2 p-2 bg-surface-700/30 rounded-lg border border-surface-600/20 text-xs">
                <PolicyStatusIcon status={check.status} />
                <span className={`px-1.5 py-0.5 rounded text-xs border flex-shrink-0 ${CATEGORY_COLORS[check.category] || 'bg-slate-500/10 border-slate-500/20 text-slate-400'}`}>
                  {check.category}
                </span>
                <span className="text-slate-300 flex-1 truncate">{check.policy_name}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state */}
      {!isRunning && !fraudAnalysis && !policyValidation && (
        <div className="flex-1 flex flex-col items-center justify-center text-slate-600">
          <ShieldCheck className="w-8 h-8 mb-2 opacity-30" />
          <p className="text-sm">Compliance scan pending</p>
          <p className="text-xs mt-1">Run pipeline to activate</p>
        </div>
      )}
    </div>
  );
}
