/**
 * Procurement Routes
 * POST /api/procurement/parse
 * POST /api/procurement/pipeline
 * POST /api/procurement/approve
 *
 * ProcureGuard AI — Core Procurement API
 */

const express = require('express');
const { verifyToken, requireRole, generateHITLToken, verifyHITLToken } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { ParseRequestSchema, PipelineRequestSchema, ApprovalRequestSchema } = require('../schemas/zodSchemas');
const { runParserAgent } = require('../agents/parserAgent');
const { runFullPipeline, processApproval } = require('../agents/coordinatorAgent');
const { supabaseAdmin } = require('../db/supabase');

const router = express.Router();

// All procurement routes require authentication
router.use(verifyToken);

// ─────────────────────────────────────────────
// POST /api/procurement/parse
// Runs Parser Agent (1A + 1B) only
// ─────────────────────────────────────────────
router.post('/parse', validate(ParseRequestSchema), async (req, res) => {
  try {
    const { ticket_text, ticket_source, department, cost_center } = req.body;

    const result = await runParserAgent(ticket_text, {
      user_id: req.user.id,
      department: department || req.user.department,
      cost_center,
      ticket_source,
    });

    return res.json({
      success: true,
      message: 'Ticket parsed successfully.',
      data: {
        request_id: result.request_id,
        parsed_requirement: result.parsed_requirement,
        budget_validation: result.budget_validation,
        agent_states: result.agent_states,
        duration_ms: result.total_duration_ms,
      },
    });
  } catch (err) {
    console.error('[Parse Route] Error:', err.message);
    return res.status(500).json({ success: false, error: `Parsing failed: ${err.message}` });
  }
});

// ─────────────────────────────────────────────
// POST /api/procurement/pipeline — Full SSE Pipeline
// Streams real-time agent status updates via Server-Sent Events
// ─────────────────────────────────────────────
router.post('/pipeline', async (req, res) => {
  // Validate manually to allow SSE headers to be set first
  const parseResult = PipelineRequestSchema.safeParse(req.body);
  if (!parseResult.success) {
    return res.status(400).json({ success: false, error: 'Validation failed', details: parseResult.error.errors });
  }
  const { request_id } = parseResult.data;

  // Fetch the original procurement request
  const { data: procRequest, error: fetchError } = await supabaseAdmin
    .from('procurement_requests')
    .select('*')
    .eq('id', request_id)
    .single();

  if (fetchError || !procRequest) {
    return res.status(404).json({ success: false, error: 'Procurement request not found. Run /parse first.' });
  }

  // Set up Server-Sent Events
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
  res.flushHeaders();

  const sendEvent = (eventName, data) => {
    if (!res.writableEnded) {
      res.write(`event: ${eventName}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    }
  };

  // Keep-alive ping every 15 seconds
  const pingInterval = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 15000);

  sendEvent('pipeline_started', {
    pipeline_run_id: 'initializing',
    request_id,
    message: 'Coordinator Agent initializing pipeline...',
    timestamp: new Date().toISOString(),
  });

  try {
    const finalState = await runFullPipeline(
      procRequest.raw_ticket,
      {
        request_id,
        user_id: req.user.id,
        department: procRequest.department,
        cost_center: req.body.cost_center,
      },
      (state) => {
        sendEvent('state_update', state);
      }
    );

    // Generate HITL token if required
    let hitlToken = null;
    if (finalState.hitl_required) {
      hitlToken = generateHITLToken(finalState.pipeline_run_id, finalState.hitl_tier);
    }

    sendEvent('pipeline_complete', {
      ...finalState,
      hitl_token: hitlToken,
      message: finalState.hitl_required
        ? `Pipeline complete. ${finalState.hitl_tier?.toUpperCase()} approval required.`
        : 'Pipeline complete. Ready for ERP commit.',
    });

  } catch (err) {
    console.error('[Pipeline Route] Fatal error:', err.message);
    sendEvent('pipeline_error', { error: err.message, timestamp: new Date().toISOString() });
  } finally {
    clearInterval(pingInterval);
    res.end();
  }
});

// ─────────────────────────────────────────────
// POST /api/procurement/approve — HITL CFO Sign-Off
// ─────────────────────────────────────────────
router.post('/approve', validate(ApprovalRequestSchema), async (req, res) => {
  try {
    const { pipeline_run_id, approver_role, decision, notes, hitl_token } = req.body;

    // Verify the HITL token
    let tokenPayload;
    try {
      tokenPayload = verifyHITLToken(hitl_token);
    } catch (tokenErr) {
      return res.status(401).json({ success: false, error: `Invalid or expired HITL token: ${tokenErr.message}` });
    }

    // Verify token matches pipeline run
    if (tokenPayload.pipeline_run_id !== pipeline_run_id) {
      return res.status(403).json({ success: false, error: 'HITL token does not match the pipeline run ID.' });
    }

    // Verify approver has sufficient role
    const roleHierarchy = { cfo: 4, vp: 3, manager: 2, procurement_officer: 1 };
    const requiredRole = tokenPayload.approver_role;
    if ((roleHierarchy[req.user.role] || 0) < (roleHierarchy[requiredRole] || 0)) {
      return res.status(403).json({
        success: false,
        error: `Insufficient authority. This approval requires ${requiredRole} role.`,
      });
    }

    const result = await processApproval(pipeline_run_id, req.user.id, decision, notes);

    return res.json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (err) {
    console.error('[Approve Route] Error:', err.message);
    return res.status(500).json({ success: false, error: `Approval processing failed: ${err.message}` });
  }
});

// GET /api/procurement/requests — List user's procurement requests
router.get('/requests', async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin
      .from('procurement_requests')
      .select('*')
      .order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    if (status) query = query.eq('status', status);
    if (req.user.role === 'procurement_officer') query = query.eq('user_id', req.user.id);

    const { data, error, count } = await query;
    if (error) throw error;

    return res.json({ success: true, data: data || [], pagination: { page: parseInt(page), limit: parseInt(limit), total: count || 0 } });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Failed to fetch requests.' });
  }
});

// GET /api/procurement/pipeline/:id — Get pipeline run state
router.get('/pipeline/:id', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('procurement_pipeline_runs')
      .select('*')
      .eq('id', req.params.id)
      .single();

    if (error || !data) return res.status(404).json({ success: false, error: 'Pipeline run not found.' });

    return res.json({ success: true, data });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Failed to fetch pipeline run.' });
  }
});

module.exports = router;
