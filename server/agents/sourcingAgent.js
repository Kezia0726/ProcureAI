/**
 * Agent 2: Vendor Sourcing Agent
 * Sub-Agent 2A: Vendor Historical Profiler
 * Sub-Agent 2B: Risk & Sanctions Screener
 *
 * ProcureGuard AI — Vendor Intelligence Layer
 */

const { callGemini, AGENT_PROMPTS } = require('../utils/gemini');
const { supabaseAdmin } = require('../db/supabase');

const VENDOR_PROFILE_SCHEMA = {
  type: 'object',
  properties: {
    vendor_name: { type: 'string' },
    performance_rating: { type: 'number' },
    delivery_sla_pct: { type: 'number' },
    avg_historical_price: { type: 'number' },
    price_variance_pct: { type: 'number' },
    total_past_contracts: { type: 'number' },
    preferred_vendor: { type: 'boolean' },
    volume_discount_available: { type: 'boolean' },
    estimated_quote: { type: 'number' },
    contact_email: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' } },
    weaknesses: { type: 'array', items: { type: 'string' } },
    overall_rank: { type: 'number' },
    category_expertise: { type: 'string' },
  },
  required: ['vendor_name', 'performance_rating', 'estimated_quote', 'overall_rank'],
};

const VENDOR_LIST_SCHEMA = {
  type: 'object',
  properties: {
    vendors: {
      type: 'array',
      items: VENDOR_PROFILE_SCHEMA,
    },
    sourcing_summary: { type: 'string' },
    recommended_vendor: { type: 'string' },
    market_price_range: {
      type: 'object',
      properties: {
        min: { type: 'number' },
        max: { type: 'number' },
        avg: { type: 'number' },
      },
    },
  },
  required: ['vendors', 'recommended_vendor'],
};

const SANCTIONS_SCHEMA = {
  type: 'object',
  properties: {
    vendor_name: { type: 'string' },
    risk_score: { type: 'number' },
    clearance_status: { type: 'string', enum: ['cleared', 'flagged', 'blocked'] },
    sanctions_matches: { type: 'array', items: { type: 'string' } },
    ownership_risks: { type: 'array', items: { type: 'string' } },
    adverse_media: { type: 'array', items: { type: 'string' } },
    recommended_action: { type: 'string', enum: ['proceed', 'escalate', 'reject'] },
    screening_details: { type: 'string' },
  },
  required: ['vendor_name', 'risk_score', 'clearance_status', 'recommended_action'],
};

// ─────────────────────────────────────────────
// SUB-AGENT 2A: Vendor Historical Profiler
// ─────────────────────────────────────────────

async function runVendorProfiler(parsedRequirement) {
  console.log('[Sub-Agent 2A] Starting Vendor Historical Profiler...');
  const startTime = Date.now();

  // Fetch historical vendor data from DB
  const { data: dbVendors } = await supabaseAdmin
    .from('vendors')
    .select('*')
    .order('performance_rating', { ascending: false })
    .limit(20);

  const vendorContext = dbVendors && dbVendors.length > 0
    ? `\n\nHISTORICAL VENDOR DATABASE:\n${JSON.stringify(dbVendors, null, 2)}`
    : '\n\nNo historical vendor data in DB. Generate realistic vendor profiles based on industry standards.';

  const userPrompt = `Analyze and profile vendors for the following procurement requirement.

REQUIREMENT:
- Item: ${parsedRequirement.item_name}
- Description: ${parsedRequirement.description}
- Quantity: ${parsedRequirement.quantity}
- Budget: $${parsedRequirement.total_budget}
- Category: ${parsedRequirement.vendor_category || 'General'}
- Preferred Vendors: ${(parsedRequirement.preferred_vendors || []).join(', ') || 'None specified'}
- Technical Specs: ${(parsedRequirement.technical_specs || []).join('; ')}
${vendorContext}

Identify and rank the top 3-5 vendors that best match this requirement. 
Include estimated quotes, SLA compliance history, and performance ratings.
Generate realistic vendor profiles if no historical data available.`;

  const result = await callGemini({
    systemPrompt: AGENT_PROMPTS.VENDOR_PROFILER,
    userPrompt,
    responseSchema: VENDOR_LIST_SCHEMA,
    temperature: 0.3,
  });

  const duration = Date.now() - startTime;
  console.log(`[Sub-Agent 2A] Profiled ${result.vendors?.length || 0} vendors in ${duration}ms`);

  return {
    agent: 'vendor_profiler',
    sub_agent_id: '2A',
    result,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUB-AGENT 2B: Risk & Sanctions Screener
// ─────────────────────────────────────────────

async function runSanctionsScreener(vendors) {
  console.log('[Sub-Agent 2B] Starting Risk & Sanctions Screener...');
  const startTime = Date.now();

  const screeningResults = [];

  for (const vendor of vendors) {
    const userPrompt = `Perform a comprehensive risk and sanctions screening for the following vendor.

VENDOR DETAILS:
- Name: ${vendor.vendor_name}
- Tax ID: ${vendor.tax_id || 'Not provided'}
- Country: ${vendor.country || 'Unknown'}
- Contact: ${vendor.contact_email || 'Unknown'}

Check against:
1. OFAC Specially Designated Nationals (SDN) list
2. EU Consolidated Sanctions List
3. UN Security Council Sanctions
4. Corporate ownership/beneficial ownership red flags
5. Adverse media and regulatory violations
6. Political Exposed Person (PEP) connections

Return a detailed screening report with a risk score (0=safest, 100=highest risk).`;

    const result = await callGemini({
      systemPrompt: AGENT_PROMPTS.SANCTIONS_SCREENER,
      userPrompt,
      responseSchema: SANCTIONS_SCHEMA,
      temperature: 0.1,
    });

    result.vendor_name = vendor.vendor_name;
    result.last_screened = new Date().toISOString();
    screeningResults.push(result);

    // Update vendor screening status in DB if vendor has an ID
    if (vendor.vendor_id) {
      await supabaseAdmin
        .from('vendors')
        .update({
          sanctions_cleared: result.clearance_status === 'cleared',
          last_screened_at: new Date().toISOString(),
        })
        .eq('id', vendor.vendor_id);
    }
  }

  const duration = Date.now() - startTime;
  const cleared = screeningResults.filter(r => r.clearance_status === 'cleared').length;
  console.log(`[Sub-Agent 2B] Screened ${screeningResults.length} vendors in ${duration}ms. Cleared: ${cleared}/${screeningResults.length}`);

  return {
    agent: 'sanctions_screener',
    sub_agent_id: '2B',
    result: screeningResults,
    duration_ms: duration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

// ─────────────────────────────────────────────
// SUPERVISOR: Vendor Sourcing Agent (Agent 2)
// ─────────────────────────────────────────────

async function runSourcingAgent(parsedRequirement, context = {}) {
  console.log('[Agent 2] Vendor Sourcing Agent initializing...');
  const agentStart = Date.now();

  const agentState = {
    sourcing_agent: { status: 'running', started_at: new Date().toISOString() },
    vendor_profiler: { status: 'running', started_at: new Date().toISOString() },
    sanctions_screener: { status: 'idle' },
  };

  // Run Sub-Agent 2A
  const profileResult = await runVendorProfiler(parsedRequirement);
  agentState.vendor_profiler = { status: 'complete', completed_at: new Date().toISOString() };

  // Filter to cleared vendors only for sanctions check
  const vendorsToScreen = (profileResult.result.vendors || []).slice(0, 5);

  // Run Sub-Agent 2B
  agentState.sanctions_screener = { status: 'running', started_at: new Date().toISOString() };
  const sanctionsResult = await runSanctionsScreener(vendorsToScreen);
  agentState.sanctions_screener = { status: 'complete', completed_at: new Date().toISOString() };

  // Merge: filter out blocked vendors
  const screenedMap = {};
  for (const s of sanctionsResult.result) {
    screenedMap[s.vendor_name] = s;
  }

  const qualifiedVendors = (profileResult.result.vendors || []).filter(v => {
    const screening = screenedMap[v.vendor_name];
    return !screening || screening.clearance_status !== 'blocked';
  });

  agentState.sourcing_agent = { status: 'complete', completed_at: new Date().toISOString() };
  const totalDuration = Date.now() - agentStart;
  console.log(`[Agent 2] Sourcing Agent complete. ${qualifiedVendors.length} qualified vendors in ${totalDuration}ms`);

  return {
    agent: 'sourcing_agent',
    agent_id: '2',
    vendor_profiles: profileResult.result.vendors || [],
    qualified_vendors: qualifiedVendors,
    sanctions_results: sanctionsResult.result,
    recommended_vendor: profileResult.result.recommended_vendor,
    market_price_range: profileResult.result.market_price_range,
    sourcing_summary: profileResult.result.sourcing_summary,
    agent_states: agentState,
    sub_agent_outputs: { '2A': profileResult, '2B': sanctionsResult },
    total_duration_ms: totalDuration,
    status: 'complete',
    timestamp: new Date().toISOString(),
  };
}

module.exports = { runSourcingAgent, runVendorProfiler, runSanctionsScreener };
