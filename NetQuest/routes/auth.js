/**
 * NetQuest – register, sign in, sign out (MySQL + bcrypt + sessions)
 *
 *   POST /api/auth/register   create an account
 *   POST /api/auth/login      sign in with email OR username
 *   POST /api/auth/logout     sign out
 *   GET  /api/auth/me         who is signed in
 *
 * Needs express-session in server.js (see server.example.js).
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const router = express.Router();

const SESSION_COOKIE = 'netquest.sid'; // must match the name in server.js
const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USER_RX = /^[A-Za-z0-9_]{3,16}$/;
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10); // keeps timing the same for unknown users

/* ---------- validation (same rules as the registration form) ---------- */
function dobProblem(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Enter your date of birth.';
  const d = new Date(v + 'T00:00:00Z');
  if (isNaN(d) || d.toISOString().slice(0, 10) !== v) return 'Enter a valid date of birth.';
  const now = new Date();
  if (d > now) return 'Enter a date in the past.';
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  if (age < 13) return 'You must be at least 13 years old.';
  if (age > 120) return 'Enter a valid date of birth.';
  return '';
}
const strong = (p) => p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);

/* ---------- very small brute-force guard for login ---------- */
const tries = new Map(); // "ip|identifier" -> { count, reset }
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS = 10;
function blocked(key) {
  const r = tries.get(key);
  return !!r && Date.now() < r.reset && r.count >= MAX_FAILS;
}
function recordFail(key) {
  let r = tries.get(key);
  if (!r || Date.now() >= r.reset) r = { count: 0, reset: Date.now() + WINDOW_MS };
  r.count++;
  tries.set(key, r);
}

const regenerate = (req) => new Promise((ok, no) => req.session.regenerate((e) => (e ? no(e) : ok())));

/* ---------- POST /register ---------- */
router.post('/register', async (req, res) => {
  const b = req.body || {};
  const fullName = String(b.fullName || '').trim();
  const username = String(b.username || '').trim();
  const email = String(b.email || '').trim().toLowerCase();
  const dob = String(b.dateOfBirth || '');
  const gender = String(b.gender || '');
  const password = String(b.password || '');

  const bad = (field, message) => res.status(400).json({ field, message });
  if (fullName.length < 2 || fullName.length > 100) return bad('fullName', 'Enter your full name.');
  if (!USER_RX.test(username)) return bad('username', 'Use 3–16 letters, numbers or underscores.');
  if (!EMAIL_RX.test(email) || email.length > 255) return bad('email', 'Enter a valid email address.');
  const dobMsg = dobProblem(dob);
  if (dobMsg) return bad('dateOfBirth', dobMsg);
  if (!GENDERS.includes(gender)) return bad('gender', 'Select an option.');
  if (!strong(password)) return bad('password', 'Password must be 8 to 72 characters with a letter and a number.');

  try {
    const [dupes] = await db.query('SELECT username, email FROM users WHERE username = ? OR email = ?', [username, email]);
    for (const r of dupes) {
      if (r.username.toLowerCase() === username.toLowerCase())
        return res.status(409).json({ field: 'username', message: 'That username is already taken.' });
      if (r.email.toLowerCase() === email)
        return res.status(409).json({ field: 'email', message: 'An account with this email already exists.' });
    }
    const hash = await bcrypt.hash(password, 12);
    await db.query(
      `INSERT INTO users (full_name, username, email, date_of_birth, gender, password_hash)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [fullName, username, email, dob, gender, hash]);
    res.status(201).json({ message: 'Account created.' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      const field = /username/i.test(err.message) ? 'username' : 'email';
      return res.status(409).json({ field, message: field === 'username' ? 'That username is already taken.' : 'An account with this email already exists.' });
    }
    console.error('Register failed:', err);
    res.status(500).json({ message: 'We couldn’t create your account. Try again.' });
  }
});

/* ---------- POST /login ---------- */
router.post('/login', async (req, res) => {
  const b = req.body || {};
  const identifier = String(b.identifier || '').trim();
  const password = String(b.password || '');
  if (!identifier || !password) return res.status(400).json({ message: 'Enter your email or username and your password.' });

  const key = req.ip + '|' + identifier.toLowerCase();
  if (blocked(key)) return res.status(429).json({ message: 'Too many attempts. Try again in a few minutes.' });

  try {
    const [rows] = await db.query(
      'SELECT id, username, password_hash FROM users WHERE email = ? OR username = ? LIMIT 1',
      [identifier.toLowerCase(), identifier]);
    const user = rows[0];
    const match = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !match) {
      recordFail(key);
      return res.status(401).json({ message: 'Incorrect email, username or password.' });
    }

    tries.delete(key);
    await regenerate(req);                       // new session id after sign in
    req.session.userId = user.id;
    // "Keep me signed in" = 30 days, otherwise the cookie ends when the browser closes
    req.session.cookie.maxAge = b.remember ? 30 * 24 * 60 * 60 * 1000 : null;
    await db.query('UPDATE users SET last_login_at = NOW() WHERE id = ?', [user.id]);
    res.json({ ok: true, username: user.username });
  } catch (err) {
    console.error('Login failed:', err);
    res.status(500).json({ message: 'We couldn’t sign you in. Try again.' });
  }
});

/* ---------- POST /logout ---------- */
router.post('/logout', (req, res) => {
  const done = () => { res.clearCookie(SESSION_COOKIE); res.json({ ok: true }); };
  if (req.session) req.session.destroy(done); else done();
});

/* ---------- GET /me ---------- */
router.get('/me', async (req, res) => {
  if (!req.session || !req.session.userId) return res.status(401).json({ message: 'Please sign in.' });
  try {
    const [rows] = await db.query('SELECT username FROM users WHERE id = ?', [req.session.userId]);
    if (!rows[0]) return res.status(401).json({ message: 'Please sign in.' });
    res.json({ username: rows[0].username });
  } catch (err) {
    console.error('/me failed:', err);
    res.status(500).json({ message: 'Something went wrong.' });
  }
});

module.exports = router;
