/**
 * JWT Authentication Middleware
 * ProcureGuard AI — Route Protection
 */

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'fallback-dev-secret-change-in-production';

/**
 * Middleware: Verify JWT Bearer token.
 * Attaches decoded user payload to req.user.
 */
function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: 'Authorization required. Provide a valid Bearer token.',
    });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, error: 'Token expired. Please log in again.' });
    }
    return res.status(401).json({ success: false, error: 'Invalid token.' });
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
