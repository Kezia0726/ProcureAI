/**
 * Zod Validation Middleware
 * ProcureGuard AI — Request Body Validation
 */

const { ZodError } = require('zod');

/**
 * Factory function: returns Express middleware that validates req.body
 * against the provided Zod schema.
 *
 * @param {import('zod').ZodSchema} schema
 * @returns {import('express').RequestHandler}
 */
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const errors = result.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
        code: e.code,
      }));

      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: errors,
      });
    }

    // Replace req.body with parsed/coerced data (defaults applied)
    req.body = result.data;
    next();
  };
}

/**
 * Validate query parameters against a Zod schema.
 */
function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const errors = result.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      }));
      return res.status(400).json({ success: false, error: 'Invalid query parameters', details: errors });
    }
    req.query = result.data;
    next();
  };
}

module.exports = { validate, validateQuery };
