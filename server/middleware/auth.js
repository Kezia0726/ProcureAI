/**
 * JWT Authentication Middleware
 * ProcureGuard AI — Route Protection
 */

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-dev-secret-change-in-production';

// Default guest user — used when no auth token is provided (demo mode)
const GUEST_USER = {
  id: 'guest-00000000-0000-0000-0000-000000000001',
  email: 'guest@procureguard.ai',
  role: 'procurement_officer',
  department: 'Enterprise',
};

/**
 * Middleware: Verify JWT Bearer token.
 * Falls back to guest user if no token is provided (demo / no-auth mode).
 */
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  // No token → guest mode
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    req.user = GUEST_USER;
    return next();
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    // Invalid / expired token → fall back to guest
    req.user = GUEST_USER;
    next();
  }
}

/**
 * Middleware: Role-based access control.
 * @param {...string} allowedRoles - Roles permitted to access the route
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}`,
      });
    }
    next();
  };
}

/**
 * Generate a HITL (Human-In-The-Loop) approval token for CFO sign-off.
 * Encodes the pipeline run ID and approval tier into a short-lived JWT.
 */
function generateHITLToken(pipelineRunId, approverRole) {
  return jwt.sign(
    { type: 'hitl_approval', pipeline_run_id: pipelineRunId, approver_role: approverRole },
    JWT_SECRET,
    { expiresIn: '4h' }
  );
}

/**
 * Verify a HITL approval token.
 */
function verifyHITLToken(token) {
  const decoded = jwt.verify(token, JWT_SECRET);
  if (decoded.type !== 'hitl_approval') {
    throw new Error('Invalid HITL token type.');
  }
  return decoded;
}

/**
 * Generate a standard user auth JWT.
 */
function generateAuthToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      department: user.department,
    },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

module.exports = { verifyToken, requireRole, generateHITLToken, verifyHITLToken, generateAuthToken };
