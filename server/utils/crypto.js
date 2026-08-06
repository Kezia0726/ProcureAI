/**
 * Cryptographic Utilities
 * ProcureGuard AI — Audit Trail Integrity
 *
 * Provides SHA-256 hashing for tamper-evident audit dossiers.
 */

const crypto = require('crypto');

/**
 * Compute a SHA-256 hash of any JSON-serializable object.
 * Used by Sub-Agent 5B to create cryptographic proof of audit trail integrity.
 *
 * @param {any} data - Any JSON-serializable value
 * @returns {string} Hex-encoded SHA-256 hash
 */
function sha256Hash(data) {
  const normalized = JSON.stringify(data, Object.keys(data).sort());
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

/**
 * Compute a SHA-256 hash of a plain string.
 *
 * @param {string} str
 * @returns {string} Hex-encoded SHA-256 hash
 */
function sha256String(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

/**
 * Generate a short fingerprint (first 12 chars of SHA-256) for display.
 *
 * @param {any} data
 * @returns {string} 12-character hex fingerprint
 */
function shortFingerprint(data) {
  return sha256Hash(data).slice(0, 12).toUpperCase();
}

/**
 * Create a signed audit record — combines data with a server-side HMAC
 * using the JWT_SECRET as the signing key, providing both integrity and
 * authenticity verification.
 *
 * @param {Object} data - The audit data to sign
 * @returns {{ hash: string, hmac: string, timestamp: string, fingerprint: string }}
 */
function createAuditRecord(data) {
  const timestamp = new Date().toISOString();
  const payload = { ...data, _signed_at: timestamp };
  const hash = sha256Hash(payload);

  const hmac = crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'fallback-secret')
    .update(hash)
    .digest('hex');

  return {
    hash,
    hmac,
    timestamp,
    fingerprint: hash.slice(0, 12).toUpperCase(),
    algorithm: 'SHA-256',
    version: '1.0',
  };
}

/**
 * Verify an audit record's integrity.
 *
 * @param {Object} data - The original audit data
 * @param {string} expectedHash - The hash to verify against
 * @returns {boolean}
 */
function verifyAuditRecord(data, expectedHash) {
  const recomputedHash = sha256Hash(data);
  return crypto.timingSafeEqual(
    Buffer.from(recomputedHash, 'hex'),
    Buffer.from(expectedHash, 'hex')
  );
}

module.exports = { sha256Hash, sha256String, shortFingerprint, createAuditRecord, verifyAuditRecord };
