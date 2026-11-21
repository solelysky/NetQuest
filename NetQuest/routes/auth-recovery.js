/**
 * NetQuest – password recovery routes (Express + Nodemailer)
 *
 * Setup
 *   npm install express nodemailer
 *   In server.js:
 *     app.use(express.json());
 *     app.use('/api/auth', require('./routes/auth-recovery'));
 *     app.use(express.static('public'));
 *
 * Environment variables (.env or your host's settings)
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=587
 *   SMTP_SECURE=false
 *   SMTP_USER=yourname@gmail.com
 *   SMTP_PASS=your-app-password      (Gmail needs an App Password, not your normal one)
 *   MAIL_FROM="NetQuest <yourname@gmail.com>"
 */
const express = require('express');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const router = express.Router();

const CODE_TTL_MS = 10 * 60 * 1000;   // code valid for 10 minutes
const TOKEN_TTL_MS = 10 * 60 * 1000;  // reset token valid for 10 minutes after verifying
const RESEND_WAIT_MS = 30 * 1000;     // minimum gap between emails
const MAX_ATTEMPTS = 5;

// In-memory store. Replace with a database table or Redis for production
// so codes survive restarts and work across several server instances.
const store = new Map(); // email -> { codeHash, expires, attempts, lastSent, tokenHash, tokenExpires }

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
});

const sha = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const norm = (e) => String(e || '').trim().toLowerCase();
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
const strong = (p) => typeof p === 'string' && p.length >= 8 && p.length <= 72 && /[A-Za-z]/.test(p) && /\d/.test(p);
const fail = (res, msg, status = 400) => res.status(status).json({ message: msg });

/* ---------- Database helpers ---------- */
async function findUserByEmail(email) {
  const [rows] = await db.query('SELECT id, email FROM users WHERE email = ? LIMIT 1', [email]);
  return rows[0] || null;
}
async function updateUserPassword(email, newPassword) {
  const hash = await bcrypt.hash(newPassword, 12);
  await db.query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, email]);
}
/* -------------------------------------------------------------------- */

// 1) Request a code
router.post('/forgot-password', async (req, res) => {
  const email = norm(req.body.email);
  if (!emailOk(email)) return fail(res, 'Enter a valid email address.');

  const existing = store.get(email);
  if (existing && Date.now() - existing.lastSent < RESEND_WAIT_MS) {
    return fail(res, 'Please wait a few seconds before requesting another code.', 429);
  }

  try {
    const user = await findUserByEmail(email);
    if (user) {
      const code = String(crypto.randomInt(100000, 1000000));
      store.set(email, { codeHash: sha(code), expires: Date.now() + CODE_TTL_MS, attempts: 0, lastSent: Date.now() });
      await transporter.sendMail({
        from: process.env.MAIL_FROM || process.env.SMTP_USER,
        to: email,
        subject: 'Your NetQuest recovery code',
        text: `Your NetQuest recovery code is ${code}. It expires in 10 minutes.\n\nIf you didn't ask for this, you can ignore this email.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:420px">
          <h2 style="margin:0 0 12px">NetQuest password recovery</h2>
          <p>Use this code to reset your password. It expires in 10 minutes.</p>
          <p style="font-size:32px;font-weight:700;letter-spacing:8px;background:#e6f5ec;padding:14px 18px;border-left:4px solid #0a9b4a">${code}</p>
          <p style="color:#5b6168;font-size:13px">If you didn't ask for this, you can ignore this email.</p></div>`
      });
    }
    // Same answer whether or not the email exists, so nobody can probe for accounts.
    res.json({ message: 'If that email is registered, a recovery code has been sent.' });
  } catch (err) {
    console.error('Recovery email failed:', err);
    fail(res, 'We couldn’t send the email. Try again in a moment.', 500);
  }
});

// 2) Check the code
router.post('/verify-code', (req, res) => {
  const email = norm(req.body.email);
  const code = String(req.body.code || '');
  const rec = store.get(email);

  if (!rec || !rec.codeHash) return fail(res, 'That code is incorrect or has expired. Request a new one.');
  if (Date.now() > rec.expires) { store.delete(email); return fail(res, 'This code has expired. Request a new one.'); }
  if (rec.attempts >= MAX_ATTEMPTS) { store.delete(email); return fail(res, 'Too many attempts. Request a new code.', 429); }

  rec.attempts++;
  if (!/^\d{6}$/.test(code) || !same(sha(code), rec.codeHash)) {
    return fail(res, `That code is incorrect. ${MAX_ATTEMPTS - rec.attempts} attempts left.`);
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  rec.codeHash = null; // a code works only once
  rec.tokenHash = sha(resetToken);
  rec.tokenExpires = Date.now() + TOKEN_TTL_MS;
  res.json({ resetToken });
});

// 3) Set the new password
router.post('/reset-password', async (req, res) => {
  const email = norm(req.body.email);
  const { resetToken, password } = req.body;
  const rec = store.get(email);

  if (!rec || !rec.tokenHash || Date.now() > rec.tokenExpires || !resetToken || !same(sha(resetToken), rec.tokenHash)) {
    return fail(res, 'Your reset session has expired. Start again.', 401);
  }
  if (!strong(password)) return fail(res, 'Password must be at least 8 characters with a letter and a number.');

  try {
    await updateUserPassword(email, password);
    store.delete(email);
    res.json({ message: 'Password updated.' });
  } catch (err) {
    console.error('Password update failed:', err);
    fail(res, 'We couldn’t update your password. Try again.', 500);
  }
});

module.exports = router;
