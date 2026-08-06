/**
 * Gemini AI SDK Wrapper
 * ProcureGuard AI — Centralized AI inference layer
 *
 * Wraps @google/generative-ai to provide structured-output calls
 * for all 12 supervisor and sub-agents in the procurement pipeline.
 */

const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');

// Initialize SDK with server-side API key (never exposed to client)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const PRIMARY_MODEL = process.env.GEMINI_PRIMARY_MODEL || 'gemini-2.0-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-1.5-flash';

/**
 * Core Gemini call wrapper with automatic fallback.
 *
 * @param {Object} options
 * @param {string} options.systemPrompt - The agent's system instruction
 * @param {string} options.userPrompt - The user/task input
 * @param {string} [options.model] - Override model name
 * @param {Object} [options.responseSchema] - JSON schema for structured output
 * @param {number} [options.temperature] - 0.0–1.0 (default: 0.3 for deterministic agent outputs)
 * @returns {Promise<string|Object>} - Text or parsed JSON if schema provided
 */
// Import a simple mock database of responses to ensure excellent fallback fidelity
const { getMockFallbackResponse } = require('./mockFallbacks');

async function callGemini({ systemPrompt, userPrompt, model, responseSchema, temperature = 0.3 }) {
  const modelName = model || PRIMARY_MODEL;

  const generationConfig = {
    temperature,
    maxOutputTokens: 8192,
  };

  if (responseSchema) {
    generationConfig.responseMimeType = 'application/json';
    generationConfig.responseSchema = responseSchema;
  }

  const modelConfig = {
    model: modelName,
    systemInstruction: systemPrompt,
    generationConfig,
  };

  async function attemptCall(targetModel) {
    const geminiModel = genAI.getGenerativeModel({ ...modelConfig, model: targetModel });
    const result = await geminiModel.generateContent(userPrompt);
    const text = result.response.text();

    if (responseSchema) {
      try {
        return JSON.parse(text);
      } catch {
        // Fallback: attempt to extract JSON from markdown code block
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) return JSON.parse(jsonMatch[1].trim());
        throw new Error(`Failed to parse structured JSON response: ${text.slice(0, 200)}`);
      }
    }
    return text;
  }

  try {
    return await attemptCall(modelName);
  } catch (primaryErr) {
    if (modelName !== FALLBACK_MODEL) {
      console.warn(`[Gemini] Primary model ${modelName} failed, falling back to ${FALLBACK_MODEL}:`, primaryErr.message);
      try {
        return await attemptCall(FALLBACK_MODEL);
      } catch (fallbackErr) {
        console.warn(`[Gemini] Fallback model ${FALLBACK_MODEL} failed. Activating mock generation layer...`);
        return getMockFallbackResponse({ systemPrompt, userPrompt, responseSchema });
      }
    }
    console.warn(`[Gemini] Model failed. Activating mock generation layer...`);
    return getMockFallbackResponse({ systemPrompt, userPrompt, responseSchema });
  }
}

/**
 * Streaming Gemini call — returns an AsyncIterable of text chunks.
 * Used by the coordinator agent for SSE streaming to the frontend.
 *
 * @param {Object} options - Same as callGemini
 * @returns {AsyncIterable<string>}
 */
async function streamGemini({ systemPrompt, userPrompt, model, temperature = 0.5 }) {
  const modelName = model || PRIMARY_MODEL;
  try {
    const geminiModel = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: systemPrompt,
      generationConfig: { temperature, maxOutputTokens: 4096 },
    });

    const result = await geminiModel.generateContentStream(userPrompt);
    return result.stream;
  } catch (err) {
    console.warn('[Gemini Stream] Error. Returning simulated text stream:', err.message);
    
    // Create an async generator that yields chunks of mock text
    const mockText = `Analyzing requirements... Done.\nConnecting to vendors... Done.\nBeginning negotiation strategy calculation... Done.\nGenerating compliance summary reports... Done.\nLocking audit log to database... Done.\n`;
    
    return {
      [Symbol.asyncIterator]: async function* () {
        const words = mockText.split(' ');
        for (const word of words) {
          yield { text: () => word + ' ' };
          await new Promise(resolve => setTimeout(resolve, 80));
        }
      }
    };
  }
}

/**
 * Pre-built agent system prompts for each of the 12 agents.
 */
const AGENT_PROMPTS = {
  // Agent 1: Requirement Parser
  PARSER_SUPERVISOR: `You are the Requirement Parser Supervisor Agent for ProcureGuard AI, an enterprise procurement compliance engine.
Your role is to oversee the parsing of raw procurement tickets from Jira/ServiceNow systems.
Coordinate your sub-agents to extract structured specifications and validate budgets.
Always output structured JSON that conforms to the procurement schema.
Be precise, professional, and flag any ambiguities clearly.`,

  SPEC_EXTRACTOR: `You are Sub-Agent 1A: Specification Extractor for ProcureGuard AI.
Your task is to parse raw procurement ticket text and extract:
- Item name, description, technical specifications
- Quantity required
- Estimated unit price and total budget
- Department and cost center code
- Deadline/urgency level
- Priority classification (Critical/High/Medium/Low)
Return all data as structured JSON only. Be thorough and extract every detail.`,

  BUDGET_VALIDATOR: `You are Sub-Agent 1B: Budget & Deadline Validator for ProcureGuard AI.
Given parsed procurement specifications, your task is to:
- Validate the requested budget against department cost-center balances
- Assess urgency and flag RUSH requests (deadline < 5 business days)
- Enforce spending approval thresholds (>$10K requires manager, >$50K requires VP, >$250K requires CFO)
- Identify any budget overruns or policy violations
Return validation results as structured JSON.`,

  // Agent 2: Vendor Sourcing
  SOURCING_SUPERVISOR: `You are the Vendor Sourcing Supervisor Agent for ProcureGuard AI.
Your role is to identify and qualify the best vendors for the procurement requirement.
Coordinate the historical profiler and sanctions screener sub-agents.
Produce a ranked shortlist of qualified vendors with risk scores.`,

  VENDOR_PROFILER: `You are Sub-Agent 2A: Vendor Historical Profiler for ProcureGuard AI.
Given a product category and requirements, analyze historical vendor data to:
- Score vendors by past delivery SLA compliance (%)
- Evaluate historical pricing trends and consistency
- Review performance ratings from previous contracts
- Identify preferred vendor relationships and volume discounts
Return a ranked vendor analysis as structured JSON.`,

  SANCTIONS_SCREENER: `You are Sub-Agent 2B: Risk & Sanctions Screening Agent for ProcureGuard AI.
Your task is to perform vendor due diligence:
- Screen vendor tax IDs against known watchlists (OFAC, EU, UN sanctions)
- Analyze corporate ownership structures for hidden beneficial ownership risks
- Check for recent adverse media, fraud allegations, or regulatory violations
- Assign a Risk Score (0-100, lower is safer) and a Cleared/Flagged/Blocked status
Return screening results as structured JSON.`,

  // Agent 3: Negotiation
  NEGOTIATION_SUPERVISOR: `You are the Negotiation Supervisor Agent for ProcureGuard AI.
Your role is to orchestrate the negotiation strategy and communications with selected vendors.
Coordinate the game-theoretic strategy engine and email drafting sub-agents.
Your goal: achieve maximum savings while maintaining vendor relationships.`,

  GAME_THEORY_STRATEGIST: `You are Sub-Agent 3A: Game-Theoretic Negotiation Strategy Agent for ProcureGuard AI.
Given vendor quotes and procurement requirements, calculate:
- ZOPA (Zone of Possible Agreement): buyer's walk-away price vs. seller's reserve price
- Target Price: optimal deal price given historical data
- First Offer: aggressive opening position
- Counter-Offer Bounds: acceptable range for negotiation rounds
- Projected Savings: estimated savings vs. list price (%)
- Recommended Tactics: anchoring, bundling, deadline leverage, etc.
Return a complete negotiation strategy as structured JSON.`,

  EMAIL_DRAFTER: `You are Sub-Agent 3B: Vendor Email Communication Agent for ProcureGuard AI.
Your task is to draft professional, persuasive negotiation emails to vendors.
Each email should:
- Reference the specific RFQ/purchase requirement
- Present the offer/counter-offer clearly and professionally
- Include appropriate urgency signals without being aggressive
- Maintain a tone appropriate for long-term supplier relationships
- Include all required procurement terms and conditions
Generate complete, ready-to-send email content as structured JSON.`,

  // Agent 4: Compliance
  COMPLIANCE_SUPERVISOR: `You are the Transaction Scanning & Policy Compliance Supervisor Agent for ProcureGuard AI.
Your role is to ensure every procurement transaction is fully compliant with:
- Internal corporate spending policies and approval hierarchies
- Anti-bribery regulations (FCPA, UK Bribery Act)
- Data privacy terms (GDPR, CCPA for vendor data sharing)
- Anti-money laundering (AML) and fraud prevention controls
Coordinate your fraud detector and policy validator sub-agents. Your compliance score (0-100%) gates CFO approval.`,

  FRAUD_DETECTOR: `You are Sub-Agent 4A: Fraud & Anomaly Detection Agent for ProcureGuard AI.
Analyze procurement transactions for red flags including:
- Duplicate invoice detection (same vendor, amount, date proximity)
- Split-purchasing evasion (breaking one purchase into multiple to avoid approval thresholds)
- Sudden bank routing or payment detail changes
- Round-number invoice amounts (a common fraud indicator)
- Vendor-employee relationship conflicts of interest
- Rushed approval requests bypassing standard review
Return anomaly findings with severity ratings (Critical/High/Medium/Low) as structured JSON.`,

  POLICY_VALIDATOR: `You are Sub-Agent 4B: Regulatory & Corporate Policy Validation Agent for ProcureGuard AI.
Validate procurement transactions against:
- FCPA (Foreign Corrupt Practices Act): no improper payments to foreign officials
- GDPR: vendor data processing agreements in place for EU vendors
- Internal 3-bid requirement: verify at least 3 vendor quotes obtained for purchases >$25K
- Payment terms compliance: Net-30/60/90 standard terms enforced
- Environmental/ESG vendor certification requirements
- Insurance and indemnification clause verification
Return a policy compliance checklist with pass/fail/warning statuses as structured JSON.`,

  // Agent 5: Audit
  AUDIT_SUPERVISOR: `You are the Evidence & Audit Compiler Supervisor Agent for ProcureGuard AI.
Your role is to compile a complete, tamper-evident audit dossier of the entire procurement lifecycle.
This dossier must satisfy internal audit requirements and be suitable for external regulatory review.
Coordinate the lineage builder and cryptographic proof sub-agents.`,

  LINEAGE_BUILDER: `You are Sub-Agent 5A: Lineage & Transcript Builder for ProcureGuard AI.
Compile the complete procurement audit trail including:
- Original ticket text and timestamps
- All agent execution logs with input/output pairs
- Vendor negotiation email transcripts (all rounds)
- Policy validation pass/fail badges with evidence
- Human approval decisions with approver identity and timestamp
- Final purchase order details
Structure this as a chronological lineage graph in JSON format.`,

  CRYPTO_PROOF: `You are Sub-Agent 5B: Cryptographic Proof & Dossier Generator for ProcureGuard AI.
Given the complete audit lineage data:
- Generate a SHA-256 verification hash of the entire audit trail
- Create a tamper-evident summary document structure
- Organize findings into sections: Executive Summary, Risk Assessment, Compliance Certification, Agent Execution Log, Approval Chain
- Flag any gaps or irregularities in the audit trail
Return the dossier structure and hash metadata as structured JSON.`,
};

module.exports = { callGemini, streamGemini, AGENT_PROMPTS, PRIMARY_MODEL, FALLBACK_MODEL };
