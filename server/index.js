/**
 * ProcureGuard AI — Express Server Entry Point
 * Autonomous Enterprise Procurement & Compliance Engine
 */

require('dotenv').config();
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const procurementRoutes = require('./routes/procurement');
const auditRoutes = require('./routes/audit');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 5000;

// ─────────────────────────────────────────────
// MIDDLEWARE
// ─────────────────────────────────────────────

const allowedOrigins = [
  process.env.CLIENT_ORIGIN,
  'http://localhost:5173'
].filter(Boolean);

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps, curl, or server-to-server)
    if (!origin) return callback(null, true);

    const isVercel = origin.endsWith('.vercel.app') || origin.includes('vercel.app');
    const isLocal = origin.startsWith('http://localhost:');

    if (isVercel || isLocal || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      console.warn(`[CORS] Request from blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cache-Control'],
  exposedHeaders: ['Content-Type'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging (dev)
if (process.env.NODE_ENV !== 'production') {
  app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// ─────────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────────

app.use('/api/auth', authRoutes);
app.use('/api/procurement', procurementRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'ProcureGuard AI Engine',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    agents: 12,
    models: {
      primary: process.env.GEMINI_PRIMARY_MODEL || 'gemini-2.0-flash',
      fallback: process.env.GEMINI_FALLBACK_MODEL || 'gemini-1.5-flash',
    },
    db: process.env.SUPABASE_URL ? 'connected' : 'not_configured',
  });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found.' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err.message, err.stack);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error.' : err.message,
  });
});

// ─────────────────────────────────────────────
// START SERVER
// ─────────────────────────────────────────────

app.listen(PORT, () => {
  console.log('\n╔═══════════════════════════════════════════════════╗');
  console.log('║       ProcureGuard AI — Enterprise Engine         ║');
  console.log('╚═══════════════════════════════════════════════════╝');
  console.log(`  🚀 Server running on http://localhost:${PORT}`);
  console.log(`  🤖 Gemini Model: ${process.env.GEMINI_PRIMARY_MODEL || 'gemini-2.0-flash'}`);
  console.log(`  🗃️  Database: ${process.env.SUPABASE_URL ? 'Supabase Connected' : '⚠️  Not configured'}`);
  console.log(`  🌍 CORS Origin: ${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}`);
  console.log(`  📋 12-Agent Hierarchy: READY`);
  console.log('');
});

module.exports = app;
