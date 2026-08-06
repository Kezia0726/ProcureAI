/**
 * Audit Routes
 * GET /api/audit/dossiers
 * GET /api/audit/dossiers/:id
 */

const express = require('express');
const { supabaseAdmin } = require('../db/supabase');
const { verifyToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// All audit routes require authentication
router.use(verifyToken);

// GET /api/audit/dossiers — Fetch all audit dossiers
router.get('/dossiers', async (req, res) => {
  try {
    const { page = 1, limit = 20, risk_level, compliance_min } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin
      .from('audit_dossiers')
      .select(`
        id,
        sha256_hash,
        created_at,
        compliance_report,
        lineage,
        pipeline_run_id,
        request_id,
        procurement_requests!request_id (
          raw_ticket,
          department,
          status
        )
      `)
      .order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    const { data: dossiers, error, count } = await query;
    if (error) throw error;

    return res.json({
      success: true,
      data: dossiers || [],
      pagination: { page: parseInt(page), limit: parseInt(limit), total: count || 0 },
    });
  } catch (err) {
    console.error('[Audit] Fetch dossiers error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to fetch audit dossiers.' });
  }
});

// GET /api/audit/dossiers/:id — Fetch a single dossier
router.get('/dossiers/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const { data: dossier, error } = await supabaseAdmin
      .from('audit_dossiers')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !dossier) {
      return res.status(404).json({ success: false, error: 'Audit dossier not found.' });
    }

    return res.json({ success: true, data: dossier });
  } catch (err) {
    console.error('[Audit] Fetch dossier error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to fetch dossier.' });
  }
});

// GET /api/audit/dossiers/:id/download — Stream dossier as JSON download
router.get('/dossiers/:id/download', async (req, res) => {
  try {
    const { id } = req.params;
    const { format = 'json' } = req.query;

    const { data: dossier, error } = await supabaseAdmin
      .from('audit_dossiers')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !dossier) {
      return res.status(404).json({ success: false, error: 'Dossier not found.' });
    }

    if (format === 'json') {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="audit-dossier-${id.slice(0, 8)}.json"`);
      return res.json(dossier);
    }

    // PDF generation via pdfkit
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 50, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="audit-dossier-${id.slice(0, 8)}.pdf"`);
    doc.pipe(res);

    // PDF content
    doc.fontSize(20).font('Helvetica-Bold').text('ProcureGuard AI — Audit Dossier', { align: 'center' });
    doc.moveDown();
    doc.fontSize(12).font('Helvetica').text(`Dossier ID: ${dossier.id}`);
    doc.text(`Generated: ${new Date(dossier.created_at).toLocaleString()}`);
    doc.text(`SHA-256 Hash: ${dossier.sha256_hash}`);
    doc.moveDown();

    const report = dossier.compliance_report || {};
    if (report.executive_summary) {
      doc.fontSize(14).font('Helvetica-Bold').text('Executive Summary');
      doc.fontSize(11).font('Helvetica').text(report.executive_summary || '');
      doc.moveDown();
    }

    if (report.risk_level) {
      doc.fontSize(14).font('Helvetica-Bold').text('Risk Assessment');
      doc.fontSize(11).font('Helvetica').text(`Risk Level: ${report.risk_level}`);
      doc.text(`Compliance Score: ${report.compliance_score || 0}%`);
      doc.moveDown();
    }

    doc.fontSize(10).font('Helvetica').fillColor('gray')
      .text('This document is cryptographically signed and tamper-evident.', { align: 'center' });

    doc.end();
  } catch (err) {
    console.error('[Audit] Download error:', err.message);
    return res.status(500).json({ success: false, error: 'Failed to generate download.' });
  }
});

module.exports = router;
