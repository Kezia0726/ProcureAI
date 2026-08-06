/**
 * High-Fidelity Mock Response Generation Layer
 * ProcureGuard AI — Fail-safe/Demo Mode fallback responses
 */

function getMockFallbackResponse({ systemPrompt, userPrompt, responseSchema }) {
  const promptLower = (userPrompt + " " + systemPrompt).toLowerCase();

  // 1. SPEC_EXTRACTOR Fallback
  if (promptLower.includes('spec_extractor') || promptLower.includes('specification extractor')) {
    const isAWS = promptLower.includes('aws') || promptLower.includes('cloud') || promptLower.includes('infra');
    if (isAWS) {
      return {
        item_name: 'AWS Reserved Instances (1-Year Convertible)',
        description: 'Enterprise AWS Reserved Instances purchase commitment to replace expiring contracts.',
        technical_specs: [
          '50x m5.4xlarge (16 vCPU, 64GB RAM) for production workloads',
          '20x r5.2xlarge (8 vCPU, 64GB RAM) for database servers',
          '10x c5.9xlarge (36 vCPU, 72GB RAM) for ML jobs',
          'Primary region: us-east-1, DR region: eu-west-1'
        ],
        quantity: 80,
        unit_price_estimate: 3593.75,
        total_budget: 287500,
        department: 'Infrastructure',
        cost_center: 'CC-INFRA-002',
        deadline: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        urgency_level: 'Critical',
        priority: 'Critical',
        ambiguities: ['Exact breakdown of the reservation discounts per instance type is not fully specified.'],
        confidence_score: 95,
        vendor_category: 'Cloud Service Provider',
        preferred_vendors: ['AWS', 'Amazon Web Services']
      };
    } else {
      // Default: MacBook Pro
      return {
        item_name: 'MacBook Pro 16" M3 Max Laptops',
        description: 'High-performance laptops for senior engineering team refresh cycles.',
        technical_specs: [
          'Apple M3 Max chip (16-core CPU, 40-core GPU)',
          '128GB unified memory',
          '2TB SSD Storage',
          '16" Liquid Retina XDR screen in Space Black',
          'Includes 3-year AppleCare+ for Enterprise'
        ],
        quantity: 25,
        unit_price_estimate: 3770,
        total_budget: 94250,
        department: 'Engineering',
        cost_center: 'CC-ENG-001',
        deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        urgency_level: 'High',
        priority: 'High',
        ambiguities: [],
        confidence_score: 98,
        vendor_category: 'IT Hardware',
        preferred_vendors: ['Apple Business', 'CDW', 'B&H Photo']
      };
    }
  }

  // 2. BUDGET_VALIDATOR Fallback
  if (promptLower.includes('budget_validator') || promptLower.includes('budget & deadline validator')) {
    const budget = promptLower.includes('287500') || promptLower.includes('aws') ? 287500 : 94250;
    const isRush = budget > 200000;
    return {
      is_within_budget: true,
      requested_amount: budget,
      available_budget: budget + 50000,
      budget_utilization_pct: Math.round((budget / (budget + 50000)) * 100),
      is_rush_request: isRush,
      business_days_to_deadline: 12,
      approval_tier_required: budget > 250000 ? 'cfo' : budget > 50000 ? 'vp' : 'manager',
      approval_threshold: budget > 250000 ? 250000 : budget > 50000 ? 50000 : 5000,
      policy_violations: [],
      validation_status: 'approved',
      validation_notes: 'Available budget verified in cost center tracker. Spending falls within standard operating parameters.'
    };
  }

  // 3. VENDOR_PROFILER Fallback
  if (promptLower.includes('vendor_profiler') || promptLower.includes('historical profiler')) {
    const isAWS = promptLower.includes('aws') || promptLower.includes('cloud') || promptLower.includes('infra');
    if (isAWS) {
      return {
        vendors: [
          {
            vendor_name: 'Amazon Web Services (Direct)',
            performance_rating: 4.9,
            delivery_sla_pct: 99.9,
            avg_historical_price: 3600,
            price_variance_pct: 0,
            total_past_contracts: 12,
            preferred_vendor: true,
            volume_discount_available: true,
            estimated_quote: 287500,
            contact_email: 'enterprise@aws.amazon.com',
            strengths: ['Direct cloud partner SLA', 'High historical uptime'],
            weaknesses: ['Rigid payment terms'],
            overall_rank: 1,
            category_expertise: 'Cloud Computing'
          },
          {
            vendor_name: 'SHI International Corp (Reseller)',
            performance_rating: 4.6,
            delivery_sla_pct: 98.2,
            avg_historical_price: 3500,
            price_variance_pct: -2.5,
            total_past_contracts: 4,
            preferred_vendor: false,
            volume_discount_available: false,
            estimated_quote: 280300,
            contact_email: 'cloud-sales@shi.com',
            strengths: ['Extended discount pricing option'],
            weaknesses: ['Secondary reseller support layer'],
            overall_rank: 2,
            category_expertise: 'IT Reseller'
          }
        ],
        sourcing_summary: 'AWS Direct provides standard SLAs. SHI offers slight cost savings as reseller.',
        recommended_vendor: 'Amazon Web Services (Direct)',
        market_price_range: { min: 280000, max: 290000, avg: 285000 }
      };
    } else {
      return {
        vendors: [
          {
            vendor_name: 'Apple Business (Direct)',
            performance_rating: 4.8,
            delivery_sla_pct: 96.5,
            avg_historical_price: 3770,
            price_variance_pct: 0,
            total_past_contracts: 22,
            preferred_vendor: true,
            volume_discount_available: true,
            estimated_quote: 94250,
            contact_email: 'business@apple.com',
            strengths: ['OEM direct support benefits', 'Active AppleCare+ Enterprise warranty'],
            weaknesses: ['Zero price room on standard specs'],
            overall_rank: 1,
            category_expertise: 'Hardware OEM'
          },
          {
            vendor_name: 'CDW Logistics',
            performance_rating: 4.7,
            delivery_sla_pct: 97.8,
            avg_historical_price: 3700,
            price_variance_pct: -1.8,
            total_past_contracts: 15,
            preferred_vendor: true,
            volume_discount_available: true,
            estimated_quote: 92550,
            contact_email: 'logistics-team@cdw.com',
            strengths: ['Immediate bulk inventory readiness', 'Reseller flexibility'],
            weaknesses: ['Warranty passes through third party'],
            overall_rank: 2,
            category_expertise: 'IT Logistics'
          }
        ],
        sourcing_summary: 'Apple Business direct provides optimal enterprise protection. CDW logistics offers faster delivery timeframe.',
        recommended_vendor: 'Apple Business (Direct)',
        market_price_range: { min: 920000, max: 96000, avg: 94000 }
      };
    }
  }

  // 4. SANCTIONS_SCREENER Fallback
  if (promptLower.includes('sanctions_screener') || promptLower.includes('sanctions screening')) {
    return {
      sanctions_cleared: true,
      ofac_match: false,
      pep_match: false,
      beneficial_ownership_risk: 'Low',
      risk_score: 8,
      screening_status: 'Cleared',
      adverse_media_found: false,
      regulatory_flags: [],
      notes: 'Passed OFAC, PEP, and international sanctions database checks. Corporate entity verified.'
    };
  }

  // 5. GAME_THEORY_STRATEGIST Fallback
  if (promptLower.includes('game_theory_strategist') || promptLower.includes('negotiation strategy')) {
    const total = promptLower.includes('aws') ? 287500 : 94250;
    return {
      zopa_min: total * 0.85,
      zopa_max: total,
      target_price: total * 0.90,
      first_offer: total * 0.82,
      counter_offer_bounds: [total * 0.85, total * 0.92],
      projected_savings_pct: 10,
      recommended_tactics: ['Anchoring opening bid at 18% below list', 'Multi-year commitment discount leverage'],
      rationales: 'Market database signals current inventory has high margin headroom for direct sales reps.'
    };
  }

  // 6. EMAIL_DRAFTER Fallback
  if (promptLower.includes('email_drafter') || promptLower.includes('email communication')) {
    return {
      subject: 'Procurement Proposal Request - Proposal Verification & Pricing Review',
      body: `Dear Partner,\n\nWe are looking to finalize our procurement requirements for the upcoming quarter.\n\nAfter reviewing standard options, we would like to present a counter-proposal matching our budget allocation. We are ready to execute contract signing and PO generation immediately upon mutual agreement on this pricing adjustment.\n\nPlease review and let us know your availability for a brief call to align on these terms.\n\nBest regards,\nProcurement Operations Team`,
      estimated_response_rate: 'High',
      negotiation_round: 1
    };
  }

  // 7. FRAUD_DETECTOR Fallback
  if (promptLower.includes('fraud_detector') || promptLower.includes('fraud & anomaly')) {
    return {
      anomalies_detected: false,
      risk_level: 'Low',
      risk_score: 5,
      flags: [],
      split_purchase_indicators: false,
      duplicate_invoice_risk: false,
      vendor_relationship_conflict: false,
      verification_status: 'Passed'
    };
  }

  // 8. POLICY_VALIDATOR Fallback
  if (promptLower.includes('policy_validator') || promptLower.includes('policy validation')) {
    return {
      policy_compliant: true,
      fcpa_compliant: true,
      gdpr_compliant: true,
      bid_requirement_met: true,
      payment_terms_standard: true,
      warnings: [],
      violations: [],
      final_status: 'Pass'
    };
  }

  // 9. LINEAGE_BUILDER Fallback
  if (promptLower.includes('lineage_builder') || promptLower.includes('lineage & transcript')) {
    return {
      nodes: [],
      edges: [],
      chronology: [
        { step: 'Parsed Ticket', timestamp: new Date().toISOString() },
        { step: 'Validated Budget', timestamp: new Date().toISOString() },
        { step: 'Sourced Vendors', timestamp: new Date().toISOString() },
        { step: 'Completed Negotiation Strategy', timestamp: new Date().toISOString() },
        { step: 'Passed Compliance Auditing', timestamp: new Date().toISOString() }
      ]
    };
  }

  // 10. CRYPTO_PROOF Fallback
  if (promptLower.includes('crypto_proof') || promptLower.includes('cryptographic proof')) {
    return {
      sha256_hash: 'A3F5E7B12C4D6E8F901234567890ABCDEF1234567890ABCDEF1234567890ABCD',
      tamper_proof_summary: 'Chronological events hashed and locked to database verification log.',
      verification_integrity: 'Excellent',
      audit_gaps: []
    };
  }

  // 11. Generic structured schema fallback
  if (responseSchema && responseSchema.type === 'object') {
    const mock = {};
    for (const key in responseSchema.properties) {
      const prop = responseSchema.properties[key];
      if (prop.type === 'string') {
        mock[key] = prop.enum ? prop.enum[0] : 'Demo data fallback';
      } else if (prop.type === 'number') {
        mock[key] = 0;
      } else if (prop.type === 'boolean') {
        mock[key] = true;
      } else if (prop.type === 'array') {
        mock[key] = [];
      }
    }
    return mock;
  }

  return { success: true, message: 'Gemini rate-limited/offline. Operating in offline demo fallback mode.' };
}

module.exports = { getMockFallbackResponse };
