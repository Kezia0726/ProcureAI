import React, { useEffect, useRef, useState } from 'react';
import { Mail, ChevronDown, ChevronUp, Clock, DollarSign, MessageSquare } from 'lucide-react';

function formatTime(isoStr) {
  if (!isoStr) return '';
  return new Date(isoStr).toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function RoundBadge({ round }) {
  return (
    <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-brand-600/20 border border-brand-500/30 text-brand-400 text-xs font-bold font-mono">
      {round}
    </span>
  );
}

function NegotiationRound({ entry, index }) {
  const [expanded, setExpanded] = useState(index === 0);
  const { round, timestamp, buyer_email, vendor_response, buyer_offer, vendor_counter, deal_reached, final_price } = entry;

  return (
    <div className={`border rounded-xl overflow-hidden transition-all duration-300 ${
      deal_reached ? 'border-success-500/30 bg-success-500/5' : 'border-surface-600/40 bg-surface-800/30'
    }`}>
      {/* Round header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-3 hover:bg-surface-700/30 transition-colors text-left"
      >
        <RoundBadge round={round} />
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-white">Round {round}</span>
            {deal_reached && <span className="text-xs text-success-400 font-medium">✓ Deal Reached</span>}
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-500 mt-0.5">
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{formatTime(timestamp)}</span>
            <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" />Offered: ${buyer_offer?.toLocaleString()}</span>
            {vendor_counter && <span>Counter: ${vendor_counter?.toLocaleString()}</span>}
          </div>
        </div>
        {deal_reached && final_price && (
          <span className="text-sm font-bold text-success-400">${final_price?.toLocaleString()}</span>
        )}
        {expanded ? <ChevronUp className="w-4 h-4 text-slate-500 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-500 flex-shrink-0" />}
      </button>

      {/* Email content */}
      {expanded && buyer_email && (
        <div className="border-t border-surface-600/30">
          {/* Buyer email */}
          <div className="p-3 border-b border-surface-600/20">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-6 h-6 rounded-full bg-brand-600/20 border border-brand-500/30 flex items-center justify-center">
                <Mail className="w-3 h-3 text-brand-400" />
              </div>
              <span className="text-xs font-semibold text-brand-400">Buyer → Vendor</span>
              <span className="text-xs text-slate-500">{buyer_email.email_type?.replace('_', ' ').toUpperCase()}</span>
            </div>
            <div className="bg-surface-700/40 rounded-lg p-3">
              <div className="text-xs font-medium text-slate-300 mb-1">Subject: {buyer_email.subject}</div>
              <div className="text-xs text-slate-400 leading-relaxed whitespace-pre-line line-clamp-6">
                {buyer_email.body}
              </div>
            </div>
          </div>

          {/* Vendor response */}
          {vendor_response && (
            <div className="p-3">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center">
                  <MessageSquare className="w-3 h-3 text-amber-400" />
                </div>
                <span className="text-xs font-semibold text-amber-400">Vendor Response</span>
                <span className={`text-xs font-medium ${vendor_response.accepted ? 'text-success-400' : 'text-slate-500'}`}>
                  {vendor_response.accepted ? '✓ Accepted' : `Counter: $${vendor_response.counter_price?.toLocaleString()}`}
                </span>
              </div>
              <div className="bg-surface-700/40 rounded-lg p-3">
                <div className="text-xs text-slate-400 leading-relaxed">{vendor_response.counter_message}</div>
                {vendor_response.concessions_offered?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {vendor_response.concessions_offered.map((c, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-amber-400">{c}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function NegotiationTerminal({ transcript = [], strategy, targetVendor, finalPrice, savingsPct, isRunning }) {
  const terminalRef = useRef(null);

  useEffect(() => {
    if (terminalRef.current && isRunning) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [transcript, isRunning]);

  const hasData = transcript.length > 0 || strategy;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="section-header mb-0">
          <Mail className="w-4 h-4 text-amber-400" />
          Negotiation Terminal
        </div>
        {targetVendor && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">Vendor:</span>
            <span className="text-xs font-semibold text-white bg-surface-700 px-2.5 py-1 rounded-lg border border-surface-600/50">{targetVendor}</span>
          </div>
        )}
      </div>

      {/* Strategy Summary */}
      {strategy && (
        <div className="grid grid-cols-4 gap-2 mb-4">
          {[
            { label: 'ZOPA Min', value: `$${strategy.zopa_min?.toLocaleString()}`, color: 'text-success-400' },
            { label: 'Target Price', value: `$${strategy.target_price?.toLocaleString()}`, color: 'text-brand-400' },
            { label: 'Opening Offer', value: `$${strategy.opening_offer?.toLocaleString()}`, color: 'text-amber-400' },
            { label: 'Walk-Away', value: `$${strategy.walk_away_price?.toLocaleString()}`, color: 'text-danger-400' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-surface-700/40 border border-surface-600/30 rounded-lg p-2 text-center">
              <div className={`text-sm font-bold ${color}`}>{value}</div>
              <div className="text-xs text-slate-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Terminal content */}
      <div ref={terminalRef} className="terminal flex-1 overflow-y-auto p-4 space-y-3">
        {!hasData && (
          <div className="flex flex-col items-center justify-center h-32 text-slate-600">
            <Mail className="w-8 h-8 mb-2 opacity-30" />
            <p className="text-sm">Negotiation not yet started</p>
            <p className="text-xs mt-1">Run the pipeline to see negotiation emails</p>
          </div>
        )}

        {/* System init messages */}
        {strategy && !isRunning && (
          <div className="terminal-line text-success-400/80">
            <span className="text-slate-600">[{formatTime(new Date().toISOString())}]</span>
            <span>SYSTEM: Game-Theoretic strategy computed. {strategy.tactics?.length || 0} tactics loaded.</span>
          </div>
        )}

        {/* Negotiation rounds */}
        {transcript.map((entry, i) => (
          <NegotiationRound key={i} entry={entry} index={i} />
        ))}

        {/* Running indicator */}
        {isRunning && (
          <div className="terminal-line text-brand-400 cursor-blink">
            <span className="text-slate-600">[{formatTime(new Date().toISOString())}]</span>
            <span>NEGOTIATING</span>
          </div>
        )}
      </div>

      {/* Final result footer */}
      {finalPrice && !isRunning && (
        <div className="mt-3 p-3 bg-success-500/10 border border-success-500/30 rounded-xl flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-400">Deal Concluded</div>
            <div className="text-lg font-bold text-success-400">${finalPrice?.toLocaleString()}</div>
          </div>
          {savingsPct && (
            <div className="text-right">
              <div className="text-xs text-slate-400">Savings Achieved</div>
              <div className="text-xl font-bold text-success-400">{savingsPct}%</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
