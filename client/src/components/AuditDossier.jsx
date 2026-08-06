import React, { useState, useEffect } from 'react';
import { FileText, Download, Hash, Clock, Shield, CheckCircle2, ExternalLink, ChevronDown, ChevronRight, Loader2, BookOpen } from 'lucide-react';
import { auditAPI } from '../api/client';

function HashDisplay({ hash, fingerprint }) {
  const [copied, setCopied] = useState(false);
  const copyHash = () => {
    navigator.clipboard.writeText(hash || '');
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-[#060a10] border border-surface-600/40 rounded-xl p-4 font-mono">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Hash className="w-4 h-4 text-brand-400" />
          <span className="text-xs font-semibold text-slate-300">SHA-256 Cryptographic Hash</span>
        </div>
        <button onClick={copyHash} className="text-xs text-brand-400 hover:text-brand-300 transition-colors">
          {copied ? '✓ Copied' : 'Copy'}
        </button>
      </div>
      <div className="text-xs text-success-400 break-all leading-relaxed">{hash || '—'}</div>
      {fingerprint && (
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs text-slate-500">Fingerprint:</span>
          <span className="text-xs text-brand-400 font-bold">{fingerprint}</span>
          <span className="inline-flex items-center gap-1 text-xs text-success-400">
            <CheckCircle2 className="w-3 h-3" /> Tamper-Evident
          </span>
        </div>
      )}
    </div>
  );
}

function DossierCard({ dossier, onExpand }) {
  const [expanded, setExpanded] = useState(false);
  const report = dossier.compliance_report || {};
  const complianceScore = report.compliance_score || 0;
  const riskLevel = report.risk_level || 'Unknown';

  const riskColors = {
    Low: 'text-success-400 bg-success-500/10 border-success-500/30',
    Medium: 'text-warning-400 bg-warning-500/10 border-warning-500/30',
    High: 'text-danger-400 bg-danger-500/10 border-danger-500/30',
    Critical: 'text-red-400 bg-red-500/10 border-red-500/30',
  };

  return (
    <div className="glass-card overflow-hidden">
      <button onClick={() => setExpanded(!expanded)} className="w-full p-4 text-left hover:bg-surface-700/20 transition-colors">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-white font-mono">
                #{dossier.id?.slice(0, 8).toUpperCase()}
              </span>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${riskColors[riskLevel] || 'text-slate-400 bg-surface-700 border-surface-600'}`}>
                {riskLevel} Risk
              </span>
            </div>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-xs text-slate-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(dossier.created_at).toLocaleDateString()}
              </span>
              {complianceScore > 0 && (
                <span className="text-xs text-success-400">
                  <Shield className="w-3 h-3 inline mr-1" />
                  {complianceScore}% compliant
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={(e) => { e.stopPropagation(); handleDownload(dossier.id, 'json'); }}
              className="p-1.5 text-slate-500 hover:text-brand-400 transition-colors"
              title="Download JSON"
            >
              <Download className="w-4 h-4" />
            </button>
            {expanded ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
          </div>
        </div>
      </button>

      {expanded && (
        <div className="border-t border-surface-600/30 p-4 space-y-4 animate-slide-up">
          {/* Hash */}
          <HashDisplay hash={dossier.sha256_hash} fingerprint={dossier.sha256_hash?.slice(0, 12).toUpperCase()} />

          {/* Executive summary */}
          {report.executive_summary && (
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Executive Summary</div>
              <p className="text-xs text-slate-300 leading-relaxed">{report.executive_summary}</p>
            </div>
          )}

          {/* Sections */}
          {report.sections && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Dossier Sections</div>
              {Object.entries(report.sections).map(([key, content]) => (
                <div key={key} className="p-3 bg-surface-700/30 border border-surface-600/20 rounded-lg">
                  <div className="text-xs font-medium text-slate-300 mb-1 capitalize">{key.replace(/_/g, ' ')}</div>
                  <div className="text-xs text-slate-500 line-clamp-3">{content}</div>
                </div>
              ))}
            </div>
          )}

          {/* Key findings */}
          {report.key_findings?.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Key Findings</div>
              <div className="space-y-1">
                {report.key_findings.map((f, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs text-slate-300">
                    <span className="text-brand-400 flex-shrink-0 mt-0.5">→</span>
                    {f}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Download actions */}
          <div className="flex gap-2 pt-2">
            <a href={`/api/audit/dossiers/${dossier.id}/download?format=json`} download
              className="btn-secondary flex items-center gap-2 text-xs py-2 flex-1 justify-center">
              <Download className="w-3.5 h-3.5" />Download JSON
            </a>
            <a href={`/api/audit/dossiers/${dossier.id}/download?format=pdf`} download
              className="btn-secondary flex items-center gap-2 text-xs py-2 flex-1 justify-center">
              <FileText className="w-3.5 h-3.5" />Download PDF
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

function handleDownload(id, format) {
  const token = localStorage.getItem('procureguard_token');
  window.open(`/api/audit/dossiers/${id}/download?format=${format}`, '_blank');
}

export default function AuditDossier({ currentDossier, currentHash, currentFingerprint, dossierId }) {
  const [dossiers, setDossiers] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState(currentDossier ? 'current' : 'history');

  useEffect(() => {
    fetchDossiers();
  }, []);

  useEffect(() => {
    if (currentDossier) setActiveTab('current');
  }, [currentDossier]);

  const fetchDossiers = async () => {
    setIsLoading(true);
    try {
      const { data } = await auditAPI.getDossiers();
      setDossiers(data.data || []);
    } catch (err) {
      console.error('Failed to fetch dossiers:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="section-header mb-0">
          <BookOpen className="w-4 h-4 text-emerald-400" />
          Audit Dossier Explorer
        </div>
        <button onClick={fetchDossiers} className="btn-ghost text-xs py-1 px-2 flex items-center gap-1">
          {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
          Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 p-1 bg-surface-800 rounded-lg">
        {[
          { id: 'current', label: 'Current Run', disabled: !currentDossier },
          { id: 'history', label: `History (${dossiers.length})` },
        ].map(tab => (
          <button key={tab.id}
            onClick={() => !tab.disabled && setActiveTab(tab.id)}
            disabled={tab.disabled}
            className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium transition-all ${
              activeTab === tab.id
                ? 'bg-brand-600 text-white shadow-glow-sm'
                : 'text-slate-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto space-y-3">
        {activeTab === 'current' && currentDossier && (
          <div className="space-y-4 animate-slide-up">
            <HashDisplay hash={currentHash} fingerprint={currentFingerprint} />

            {currentDossier.executive_summary && (
              <div className="p-3 bg-surface-700/30 border border-surface-600/20 rounded-xl">
                <div className="text-xs font-semibold text-slate-300 mb-2">Executive Summary</div>
                <p className="text-xs text-slate-400 leading-relaxed">{currentDossier.executive_summary}</p>
              </div>
            )}

            {/* Compliance cert badge */}
            <div className="flex items-center gap-3 p-3 bg-success-500/5 border border-success-500/20 rounded-xl">
              <CheckCircle2 className="w-8 h-8 text-success-400 flex-shrink-0" />
              <div>
                <div className="text-sm font-semibold text-success-400">Compliance Certified</div>
                <div className="text-xs text-slate-400">Dossier is cryptographically signed and tamper-evident</div>
              </div>
            </div>

            {dossierId && (
              <div className="flex gap-2">
                <a href={`/api/audit/dossiers/${dossierId}/download?format=json`} download
                  className="btn-secondary flex items-center gap-2 text-xs py-2 flex-1 justify-center">
                  <Download className="w-3.5 h-3.5" />JSON
                </a>
                <a href={`/api/audit/dossiers/${dossierId}/download?format=pdf`} download
                  className="btn-primary flex items-center gap-2 text-xs py-2 flex-1 justify-center">
                  <FileText className="w-3.5 h-3.5" />PDF Report
                </a>
              </div>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <>
            {isLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin mr-2" />
                Loading dossiers...
              </div>
            ) : dossiers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-slate-600">
                <BookOpen className="w-8 h-8 mb-2 opacity-30" />
                <p className="text-sm">No audit dossiers yet</p>
                <p className="text-xs mt-1">Run a full pipeline to generate one</p>
              </div>
            ) : (
              dossiers.map(d => <DossierCard key={d.id} dossier={d} />)
            )}
          </>
        )}
      </div>
    </div>
  );
}
