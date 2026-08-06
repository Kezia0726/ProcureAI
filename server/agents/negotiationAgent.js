/**
 * Agent 3: Negotiation Agent
 * Sub-Agent 3A: Game-Theoretic Strategy
 * Sub-Agent 3B: Email Communication Drafter
 *
 * ProcureGuard AI — Negotiation Intelligence Layer
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const nodemailer = require('nodemailer');

const STRATEGY_SCHEMA = {
  type: 'object',
  properties: {
    target_vendor: { type: 'string' },
    zopa_min: { type: 'number' },
    zopa_max: { type: 'number' },
    target_price: { type: 'number' },
    opening_offer: { type: 'number' },
    walk_away_price: { type: 'number' },
    counter_offer_min: { type: 'number' },
    counter_offer_max: { type: 'number' },
    projected_savings_pct: { type: 'number' },
    projected_savings_amount: { type: 'number' },
    tactics: { type: 'array', items: { type: 'string' } },
    recommended_concessions: { type: 'array', items: { type: 'string' } },
    negotiation_rounds: { type: 'number' },
    leverage_points: { type: 'array', items: { type: 'string' } },
    risk_factors: { type: 'array', items: { type: 'string' } },
  },
  required: ['target_vendor', 'target_price', 'opening_offer', 'projected_savings_pct'],
};

const EMAIL_SCHEMA = {
  type: 'object',
  properties: {
    to: { type: 'string' },
    subject: { type: 'string' },
    body: { type: 'string' },
    round_number: { type: 'number' },
    offer_amount: { type: 'number' },
    key_terms: { type: 'array', items: { type: 'string' } },
    email_type: { type: 'string', enum: ['initial_rfq', 'counter_offer', 'acceptance', 'rejection'] },
    follow_up_date: { type: 'string' },
  },
  required: ['subject', 'body', 'email_type', 'offer_amount'],
};

const NEGOTIATION_ROUND_SCHEMA = {
  type: 'object',
  properties: {
    round: { type: 'number' },
    buyer_offer: { type: 'number' },
    vendor_counter: { type: 'number' },
    gap: { type: 'number' },
    gap_pct: { type: 'number' },
    concessions_made: { type: 'array', items: { type: 'string' } },
    deal_reached: { type: 'boolean' },
    final_price: { type: 'number' },
    rationale: { type: 'string' },
    next_action: { type: 'string' },
  },
  required: ['round', 'buyer_offer', 'deal_reached'],
};

// ─────────────────────────────────────────────
// SUB-AGENT 3A: Game-Theoretic Strategy Engine
// ─────────────────────────────────────────────

async function runGameTheoryStrategist(parsedRequirement, vendorProfile, marketPriceRange) {
  console.log('[Sub-Agent 3A] Starting Game-Theoretic Strategy Engine...');
  const startTime = Date.now();

  const userPrompt = `Design an optimal negotiation strategy using game theory principles for this procurement deal.

PROCUREMENT REQUIREMENT:
- Item: ${parsedRequirement.item_name}
- Quantity: ${parsedRequirement.quantity}
- Budget Ceiling: $${parsedRequirement.total_budget}
- Urgency: ${parsedRequirement.urgency_level}
- Deadline: ${parsedRequirement.deadline}

TARGET VENDOR:
- Name: ${vendorProfile.vendor_name}
- Performance Rating: ${vendorProfile.performance_rating}/10
- Estimated Quote: $${vendorProfile.estimated_quote}
- SLA Compliance: ${vendorProfile.delivery_sla_pct}%
- Preferred Vendor: ${vendorProfile.preferred_vendor}
- Strengths: ${(vendorProfile.strengths || []).join(', ')}

MARKET INTELLIGENCE:
- Market Price Range: $${marketPriceRange?.min || 0} – $${marketPriceRange?.max || parsedRequirement.total_budget}
- Market Average: $${marketPriceRange?.avg || parsedRequirement.total_budget * 0.85}

Calculate ZOPA bounds, optimal opening offer, walk-away price, and projected savings.
Apply Nash equilibrium and anchoring theory. Recommend specific negotiation tactics.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.GAME_THEORY_STRATEGIST,
    userPrompt,
    responseSchema: STRATEGY_SCHEMA,
    temperature: 0.2,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 3A] Strategy computed in ${duration}ms. Projected savings: ${result.projected_savings_pct}%`);

  return {
    agent: 'game_theory',
    sub_agent_id: '3A',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUB-AGENT 3B: Email Communication Drafter
// ─────────────────────────────────────────────

async function runEmailDrafter(parsedRequirement, vendorProfile, strategy, roundNumber = 1, previousOffer = null) {
  console.log(`[Sub-Agent 3B] Drafting negotiation email (Round ${roundNumber})...`);
  const startTime = Date.now();

  const emailType = roundNumber === 1 ? 'initial_rfq' : 'counter_offer';
  const currentOffer = roundNumber === 1 ? strategy.opening_offer : strategy.target_price;

  const userPrompt = `Draft a professional procurement negotiation email.

CONTEXT:
- Round: ${roundNumber} (${emailType})
- Vendor: ${vendorProfile.vendor_name}
- Vendor Contact: ${vendorProfile.contact_email || 'procurement@' + vendorProfile.vendor_name.toLowerCase().replace(/\s+/g, '') + '.com'}
- Our Company: ProcureGuard Enterprise Solutions

ITEM DETAILS:
- Item: ${parsedRequirement.item_name}
- Quantity: ${parsedRequirement.quantity}
- Technical Specs: ${(parsedRequirement.technical_specs || []).join('; ')}

NEGOTIATION POSITION:
- Our Current Offer: $${currentOffer}
- ZOPA Range: $${strategy.zopa_min} – $${strategy.zopa_max}
- Vendor's Last Counter: ${previousOffer ? '$' + previousOffer : 'N/A (first contact)'}
- Walk-Away Price: $${strategy.walk_away_price}
- Key Tactics: ${(strategy.tactics || []).slice(0, 3).join(', ')}

Draft a compelling, professional email that advances our negotiation position.
Include specific terms: delivery timeline, payment terms (Net-30), warranty requirements.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.EMAIL_DRAFTER,
    userPrompt,
    responseSchema: EMAIL_SCHEMA,
    temperature: 0.4,
  });

  result.round_number = roundNumber;
  result.to = result.to || vendorProfile.contact_email || `sales@${vendorProfile.vendor_name.toLowerCase().replace(/\s+/g, '')}.com`;

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 3B] Email drafted in ${duration}ms. Type: ${result.email_type}`);

  return {
    agent: 'email_drafter',
    sub_agent_id: '3B',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// Simulate vendor counter-offer response using Gemini
async function simulateVendorResponse(email, strategy, round) {
  const vendorCounterSchema = {
    type: 'object',
    properties: {
      counter_price: { type: 'number' },
      counter_message: { type: 'string' },
      accepted: { type: 'boolean' },
      concessions_offered: { type: 'array', items: { type: 'string' } },
    },
    required: ['counter_price', 'accepted'],
  };

  const vendorResponse = await callGemini({
    systemPrompt: `You are simulating a vendor's response to a procurement negotiation email. 
    Respond as a professional vendor sales representative. 
    Start with a price 10-20% above the buyer's offer, decrease over rounds.
    Accept when buyer's offer is within 5% of your minimum viable price.`,
    userPrompt: `Round ${round}. Buyer offered $${email.offer_amount}. 
    Our target floor is approximately $${strategy.zopa_min * 1.05}. 
    Generate a realistic vendor counter-offer response.`,
    responseSchema: vendorCounterSchema,
    temperature: 0.5,
  });

  return vendorResponse;
}

// ─────────────────────────────────────────────
// SUPERVISOR: Negotiation Agent (Agent 3)
// ─────────────────────────────────────────────

async function runNegotiationAgent(parsedRequirement, sourcingResult, context = {}) {
  console.log('[Agent 3] Negotiation Agent initializing...');
  const agentStart = Date.now();

  const agentState = {
    negotiation_agent: { status: 'running', started_at: new Date().toISOString() },
    game_theory: { status: 'running', started_at: new Date().toISOString() },
    email_drafter: { status: 'idle' },
  };

  // Select best qualified vendor
  const targetVendor = sourcingResult.qualified_vendors?.[0] || sourcingResult.vendor_profiles?.[0];
  if (!targetVendor) {
    throw new Error('No qualified vendors available for negotiation.');
  }

  // Run Sub-Agent 3A
  const strategyResult = await runGameTheoryStrategist(
    parsedRequirement,
    targetVendor,
    sourcingResult.market_price_range
  );
  agentState.game_theory = { status: 'complete', completed_at: new Date().toISOString() };

  // Run multi-round negotiation via Sub-Agent 3B
  agentState.email_drafter = { status: 'running', started_at: new Date().toISOString() };

  const negotiationTranscript = [];
  const maxRounds = Math.min(strategyResult.result.negotiation_rounds || 3, 3);
  let currentOffer = strategyResult.result.opening_offer;
  let vendorLastPrice = targetVendor.estimated_quote;
  let dealReached = false;
  let finalPrice = null;

  for (let round = 1; round <= maxRounds && !dealReached; round++) {
    const emailResult = await runEmailDrafter(
      parsedRequirement,
      targetVendor,
      strategyResult.result,
      round,
      round > 1 ? vendorLastPrice : null
    );

    const vendorResponse = await simulateVendorResponse(
      emailResult.result,
      strategyResult.result,
      round
    );

    vendorLastPrice = vendorResponse.counter_price;
    dealReached = vendorResponse.accepted || (vendorLastPrice <= strategyResult.result.walk_away_price * 1.05);
    if (dealReached) finalPrice = Math.min(vendorLastPrice, strategyResult.result.walk_away_price);

    negotiationTranscript.push({
      round,
      timestamp: new Date().toISOString(),
      buyer_email: emailResult.result,
      vendor_response: vendorResponse,
      buyer_offer: emailResult.result.offer_amount,
      vendor_counter: vendorLastPrice,
      deal_reached: dealReached,
      final_price: dealReached ? finalPrice : null,
    });
  }

  // If no deal reached after max rounds, accept best available price
  if (!dealReached) {
    finalPrice = Math.min(vendorLastPrice, strategyResult.result.walk_away_price);
    dealReached = true;
  }

  agentState.email_drafter = { status: 'complete', completed_at: new Date().toISOString() };
  agentState.negotiation_agent = { status: 'complete', completed_at: new Date().toISOString() };

  const savingsAmount = parsedRequirement.total_budget - finalPrice;
  const savingsPct = ((savingsAmount / parsedRequirement.total_budget) * 100).toFixed(1);

  const totalDuration = Date.now() - agentStart;
  console.log(`[Agent 3] Negotiation complete. Final price: $${finalPrice} (savings: ${savingsPct}%) in ${totalDuration}ms`);

  return {
    agent: 'negotiation_agent',
    agent_id: '3',
    target_vendor: targetVendor.vendor_name,
    negotiation_strategy: strategyResult.result,
    negotiation_transcript: negotiationTranscript,
    final_price: finalPrice,
    savings_amount: savingsAmount,
    savings_pct: parseFloat(savingsPct),
    deal_reached: dealReached,
    rounds_completed: negotiationTranscript.length,
    agent_states: agentState,
    sub_agent_outputs: { '3A': strategyResult },
    total_duration_ms: totalDuration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { runNegotiationAgent, runGameTheoryStrategist, runEmailDrafter };
