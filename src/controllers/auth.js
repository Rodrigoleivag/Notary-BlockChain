const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const db = require('../db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret';
const NOTARY_ADMIN_KEY = process.env.NOTARY_ADMIN_KEY || 'secret-notary-key';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'localhost',
  port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
  secure: false,
  auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
});

function sendVerificationEmail(email, token) {
  const url = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/verify?token=${token}`;
  const msg = {
    from: process.env.SMTP_USER || 'no-reply@example.com',
    to: email,
    subject: 'Verifica tu email - Notary Blockchain',
    text: `Haz click para verificar tu email: ${url}`,
    html: `<p>Haz click para verificar tu email: <a href="${url}">${url}</a></p>`
  };
  transporter.sendMail(msg).catch(err => console.error('Mail send error', err));
  console.log('Verification link:', url);
}

router.post('/register', async (req, res) => {
  try {
    const { email, password, role = 'user', adminKey } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    if (!['user', 'notary'].includes(role)) return res.status(400).json({ error: 'Invalid role' });
    if (role === 'notary' && adminKey !== NOTARY_ADMIN_KEY) {
      return res.status(403).json({ error: 'Invalid admin key for notary role' });
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = crypto.randomBytes(24).toString('hex');
    const now = Math.floor(Date.now()/1000);
    const stmt = db.prepare('INSERT INTO users (email, password_hash, role, verification_token, verification_sent_at) VALUES (?,?,?,?,?)');
    const result = stmt.run(email.toLowerCase(), passwordHash, role, verificationToken, now);

    // send verification email (logged if SMTP not configured)
    sendVerificationEmail(email.toLowerCase(), verificationToken);

    res.json({ ok: true, userId: result.lastInsertRowid, email: email.toLowerCase(), role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

    const user = db.prepare('SELECT id, email, password_hash, role FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
    res.json({ ok: true, token, user: { email: user.email, role: user.role } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

router.get('/me', authenticateToken, (req, res) => {
  res.json({ ok: true, user: req.user });
});

// Email verification endpoint
router.get('/verify', (req, res) => {
  const token = req.query.token;
  if (!token) return res.status(400).send('Token missing');
  const user = db.prepare('SELECT id,email FROM users WHERE verification_token = ?').get(token);
  if (!user) return res.status(400).send('Invalid token');
  db.prepare('UPDATE users SET email_verified = 1, verification_token = NULL WHERE id = ?').run(user.id);
  res.send('Email verificado. Puedes cerrar esta ventana y volver a la aplicación.');
});

// Password reset request
router.post('/request-reset', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'email required' });
  const user = db.prepare('SELECT id,email FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user) return res.json({ ok: true }); // do not reveal existence
  const token = crypto.randomBytes(24).toString('hex');
  const expires = Math.floor(Date.now()/1000) + 3600; // 1h
  db.prepare('INSERT INTO password_resets (user_id, token, expires_at) VALUES (?,?,?)').run(user.id, token, expires);
  const url = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/auth/reset?token=${token}`;
  const msg = { from: process.env.SMTP_USER || 'no-reply@example.com', to: user.email, subject: 'Restablecer contraseña', text: `Reset: ${url}`, html: `<p>Reset: <a href="${url}">${url}</a></p>` };
  transporter.sendMail(msg).catch(err => console.error('Mail send error', err));
  console.log('Password reset link:', url);
  res.json({ ok: true });
});

// Perform password reset
router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body;
  if (!token || !password) return res.status(400).json({ error: 'token and password required' });
  const row = db.prepare('SELECT id,user_id,expires_at,used FROM password_resets WHERE token = ?').get(token);
  if (!row) return res.status(400).json({ error: 'invalid token' });
  if (row.used) return res.status(400).json({ error: 'token already used' });
  if (row.expires_at < Math.floor(Date.now()/1000)) return res.status(400).json({ error: 'token expired' });
  const passwordHash = await bcrypt.hash(password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, row.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

module.exports = router;
