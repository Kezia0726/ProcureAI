/**
 * Supabase PostgreSQL Client
 * ProcureGuard AI — Database Configuration
 *
 * Uses @supabase/supabase-js v2 with the service role key for server-side
 * operations (bypasses Row Level Security for admin agent operations).
 */

const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  console.warn('[Supabase] SUPABASE_URL not set — DB operations will fail.');
}

// Admin client (server-side only — uses service role key)
const supabaseAdmin = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseServiceRoleKey || supabaseAnonKey || 'placeholder-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Public client (for user-scoped operations)
const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder-key'
);

/**
 * Database schema initialization helper.
 * Call this on server startup to ensure required tables exist.
 * In production, use Supabase migrations instead.
 */
async function initializeSchema() {
  const tables = [
    {
      name: 'users',
      sql: `
        CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'procurement_officer',
          department TEXT,
          cost_center TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
    {
      name: 'procurement_requests',
      sql: `
        CREATE TABLE IF NOT EXISTS procurement_requests (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id),
          raw_ticket TEXT NOT NULL,
          parsed_specs JSONB,
          status TEXT DEFAULT 'pending',
          total_budget NUMERIC,
          department TEXT,
          deadline DATE,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
    {
      name: 'vendors',
      sql: `
        CREATE TABLE IF NOT EXISTS vendors (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL,
          tax_id TEXT UNIQUE,
          contact_email TEXT,
          country TEXT,
          performance_rating NUMERIC DEFAULT 5.0,
          delivery_sla_compliance NUMERIC DEFAULT 95.0,
          historical_prices JSONB DEFAULT '[]',
          sanctions_cleared BOOLEAN DEFAULT false,
          last_screened_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
    {
      name: 'procurement_pipeline_runs',
      sql: `
        CREATE TABLE IF NOT EXISTS procurement_pipeline_runs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          request_id UUID REFERENCES procurement_requests(id),
          agent_states JSONB DEFAULT '{}',
          negotiation_transcript JSONB DEFAULT '[]',
          compliance_score NUMERIC DEFAULT 0,
          anomalies JSONB DEFAULT '[]',
          status TEXT DEFAULT 'running',
          approved_by UUID REFERENCES users(id),
          approved_at TIMESTAMPTZ,
          erp_committed BOOLEAN DEFAULT false,
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
    {
      name: 'audit_dossiers',
      sql: `
        CREATE TABLE IF NOT EXISTS audit_dossiers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          pipeline_run_id UUID REFERENCES procurement_pipeline_runs(id),
          request_id UUID REFERENCES procurement_requests(id),
          sha256_hash TEXT NOT NULL,
          lineage JSONB DEFAULT '{}',
          compliance_report JSONB DEFAULT '{}',
          pdf_path TEXT,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
    {
      name: 'cost_centers',
      sql: `
        CREATE TABLE IF NOT EXISTS cost_centers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          code TEXT UNIQUE NOT NULL,
          department TEXT NOT NULL,
          annual_budget NUMERIC NOT NULL,
          spent_ytd NUMERIC DEFAULT 0,
          remaining_budget NUMERIC GENERATED ALWAYS AS (annual_budget - spent_ytd) STORED,
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `,
    },
  ];

  for (const table of tables) {
    try {
      const { error } = await supabaseAdmin.rpc('exec_sql', { sql: table.sql }).single();
      if (error && !error.message.includes('already exists')) {
        console.warn(`[Supabase] Schema init warning for ${table.name}:`, error.message);
      }
    } catch (err) {
      // Table may already exist or RPC not available — not fatal in dev
      console.warn(`[Supabase] Schema init skipped for ${table.name} (use Supabase migrations in production)`);
    }
  }

  console.log('[Supabase] Schema initialization complete.');
}

module.exports = { supabase, supabaseAdmin, initializeSchema };
