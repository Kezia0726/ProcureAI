/**
 * Auth Routes
 * POST /api/auth/register
 * POST /api/auth/login
 */

const express = require('express');
const bcrypt = require('bcryptjs');
const { supabaseAdmin } = require('../db/supabase');
const { generateAuthToken } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { RegisterSchema, LoginSchema } = require('../schemas/zodSchemas');

const router = express.Router();

// POST /api/auth/register
router.post('/register', validate(RegisterSchema), async (req, res) => {
  try {
    const { email, password, role, department, cost_center } = req.body;

    // Check if user already exists
    const { data: existing } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('email', email)
      .single();

    if (existing) {
      return res.status(409).json({ success: false, error: 'User with this email already exists.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(12);
    const password_hash = await bcrypt.hash(password, salt);

    // Insert user
    const { data: user, error } = await supabaseAdmin
      .from('users')
      .insert({ email, password_hash, role, department, cost_center })
      .select('id, email, role, department, cost_center, created_at')
      .single();

    if (error) throw error;

    const token = generateAuthToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: { id: user.id, email: user.email, role: user.role, department: user.department },
    });
  } catch (err) {
    console.error('[Auth] Register error:', err.message);
    return res.status(500).json({ success: false, error: 'Registration failed. Please try again.' });
  }
});

// POST /api/auth/login
router.post('/login', validate(LoginSchema), async (req, res) => {
  try {
    const { email, password } = req.body;

    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, email, password_hash, role, department, cost_center')
      .eq('email', email)
      .single();

    if (error || !user) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return res.status(401).json({ success: false, error: 'Invalid email or password.' });
    }

    const token = generateAuthToken(user);

    return res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: { id: user.id, email: user.email, role: user.role, department: user.department },
    });
  } catch (err) {
    console.error('[Auth] Login error:', err.message);
    return res.status(500).json({ success: false, error: 'Login failed. Please try again.' });
  }
});

// GET /api/auth/me
router.get('/me', require('../middleware/auth').verifyToken, async (req, res) => {
  try {
    const { data: user, error } = await supabaseAdmin
      .from('users')
      .select('id, email, role, department, cost_center, created_at')
      .eq('id', req.user.id)
      .single();

    if (error || !user) return res.status(404).json({ success: false, error: 'User not found.' });

    return res.json({ success: true, user });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'Failed to fetch user.' });
  }
});

module.exports = router;
