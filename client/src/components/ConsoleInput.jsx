import React, { useState } from 'react';
import { Terminal, Send, RotateCcw, Loader2, FileText, Sparkles, AlertCircle } from 'lucide-react';
import { procurementAPI } from '../api/client';

const SAMPLE_TICKETS = [
  {
    label: 'IT Hardware (MacBook Pro)',
    text: `PROCUREMENT REQUEST — IT Department
Ticket ID: JIRA-IT-2024-0892
Priority: HIGH
Requested By: Sarah Chen, Director of Engineering

Item: MacBook Pro 16" M3 Max Laptops
Quantity: 25 units
Specifications:
- Chip: Apple M3 Max, 16-core CPU, 40-core GPU
- RAM: 128GB unified memory
- Storage: 2TB SSD
- Display: 16" Liquid Retina XDR
- Color: Space Black

Estimated Budget: $94,250 (based on Apple Education pricing)
Department: Engineering
Cost Center: CC-ENG-001
Deadline: Q1 2025 (January 31)
Preferred Vendors: Apple Business, CDW, B&H Photo
Justification: Annual laptop refresh for senior engineers. Current fleet is 4 years old and impacting productivity.
Additional Requirements: AppleCare+ for Enterprise (3-year), Keyboard covers, USB-C hubs`,
  },
  {
    label: 'Cloud Infrastructure (AWS)',
    text: `SERVICENOW TICKET #SNW-INFRA-20241105-447
Requestor: DevOps Team Lead — Michael Torres
Department: Infrastructure
Cost Center: CC-INFRA-002
Priority: CRITICAL

Service Request: Enterprise AWS Reserved Instances
Service Type: EC2 Reserved Instance Purchase (1-Year Convertible)
Instance Types Required:
- 50x m5.4xlarge (16 vCPU, 64GB RAM) — Production workloads
- 20x r5.2xlarge (8 vCPU, 64GB RAM) — Database servers
- 10x c5.9xlarge (36 vCPU, 72GB RAM) — Compute-intensive ML jobs

Regions: us-east-1 (primary), eu-west-1 (DR)
Commitment Term: 1 Year All Upfront
Estimated Annual Cost: $287,500
Deadline: Before Nov 30 (current On-Demand contracts expire)
Note: Must negotiate enterprise discount program. AWS account manager: James Park (james.park@aws.com)`,
  },
];

export default function ConsoleInput({ onParsed, onPipelineStart, isRunning }) {
  const [ticketText, setTicketText] = useState('');
  const [department, setDepartment] = useState('');
  const [costCenter, setCostCenter] = useState('');
  const [isParsing, setIsParsing] = useState(false);
  const [parseResult, setParseResult] = useState(null);
  const [error, setError] = useState('');

  const handleParse = async () => {
    if (!ticketText.trim()) { setError('Please enter a procurement ticket.'); return; }
    setIsParsing(true);
    setError('');
    setParseResult(null);
    try {
      const { data } = await procurementAPI.parse({
        ticket_text: ticketText,
        ticket_source: 'manual',
        department,
        cost_center: costCenter,
      });
      setParseResult(data.data);
      onParsed?.(data.data);
    } catch (err) {
      const serverErr = err.response?.data?.error;
      const errorMsg = typeof serverErr === 'object'
        ? (serverErr.message || JSON.stringify(serverErr))
        : (serverErr || err.message || 'Parsing failed. Check your server connection.');
      setError(errorMsg);
    } finally {
      setIsParsing(false);
    }
  };

  const handleRunPipeline = () => {
    if (!parseResult?.request_id) { setError('Parse the ticket first.'); return; }
    onPipelineStart?.(parseResult.request_id);
  };

  const loadSample = (sample) => {
    setTicketText(sample.text);
    setError('');
    setParseResult(null);
  };

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="section-header mb-0">
          <Terminal className="w-4 h-4 text-brand-400" />
          Procurement Console
        </div>
        <div className="flex items-center gap-2">
          {SAMPLE_TICKETS.map((s, i) => (
            <button key={i} onClick={() => loadSample(s)} className="btn-ghost text-xs py-1 px-2.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ticket Input */}
      <div className="flex-1 flex flex-col gap-3">
        <div className="relative flex-1">
          <textarea
            id="ticket-input"
            value={ticketText}
            onChange={e => { setTicketText(e.target.value); setError(''); }}
            placeholder={`Paste your Jira / ServiceNow ticket here...\n\nExample:\nPROCUREMENT REQUEST — IT Department\nItem: MacBook Pro 16" M3 Max Laptops\nQuantity: 25 units\nBudget: $94,250\n...`}
            className="textarea-field h-full min-h-[200px] leading-relaxed"
            disabled={isRunning}
          />
          {ticketText && (
            <button onClick={() => { setTicketText(''); setParseResult(null); setError(''); }}
              className="absolute top-2 right-2 p-1.5 text-slate-600 hover:text-slate-400 transition-colors">
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Metadata row */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Department (optional)</label>
            <input type="text" value={department} onChange={e => setDepartment(e.target.value)}
              placeholder="e.g., Engineering" className="input-field py-2 text-xs" disabled={isRunning} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Cost Center (optional)</label>
            <input type="text" value={costCenter} onChange={e => setCostCenter(e.target.value)}
              placeholder="e.g., CC-ENG-001" className="input-field py-2 text-xs" disabled={isRunning} />
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-danger-500/10 border border-danger-500/30 rounded-lg text-danger-400 text-xs">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Parse Result Preview */}
        {parseResult && (
          <div className="p-3 bg-success-500/5 border border-success-500/20 rounded-lg animate-slide-up">
            <div className="flex items-center gap-2 mb-2">
              <FileText className="w-4 h-4 text-success-400" />
              <span className="text-xs font-semibold text-success-400">Ticket Parsed Successfully</span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <div><span className="text-slate-500">Item:</span> <span className="text-white font-medium">{parseResult.parsed_requirement?.item_name}</span></div>
              <div><span className="text-slate-500">Qty:</span> <span className="text-white font-medium">{parseResult.parsed_requirement?.quantity}</span></div>
              <div><span className="text-slate-500">Budget:</span> <span className="text-white font-medium">${parseResult.parsed_requirement?.total_budget?.toLocaleString()}</span></div>
              <div><span className="text-slate-500">Urgency:</span> <span className={`font-medium ${
                parseResult.parsed_requirement?.urgency_level === 'Critical' ? 'text-danger-400' :
                parseResult.parsed_requirement?.urgency_level === 'High' ? 'text-warning-400' :
                'text-success-400'
              }`}>{parseResult.parsed_requirement?.urgency_level}</span></div>
              <div><span className="text-slate-500">Approval:</span> <span className="text-brand-400 font-medium capitalize">{parseResult.budget_validation?.approval_tier_required}</span></div>
              <div><span className="text-slate-500">Status:</span> <span className={`font-medium ${parseResult.budget_validation?.validation_status === 'flagged' ? 'text-warning-400' : 'text-success-400'}`}>{parseResult.budget_validation?.validation_status}</span></div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          <button id="btn-parse" onClick={handleParse} disabled={isParsing || isRunning || !ticketText.trim()}
            className="btn-secondary flex items-center gap-2 flex-1">
            {isParsing ? (
              <><Loader2 className="w-4 h-4 animate-spin" />Parsing...</>
            ) : (
              <><FileText className="w-4 h-4" />Parse Ticket</>
            )}
          </button>
          <button id="btn-run-pipeline" onClick={handleRunPipeline}
            disabled={!parseResult?.request_id || isRunning || isParsing}
            className="btn-primary flex items-center gap-2 flex-1">
            {isRunning ? (
              <><Loader2 className="w-4 h-4 animate-spin" />Pipeline Running...</>
            ) : (
              <><Send className="w-4 h-4" />Run Full Pipeline</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
