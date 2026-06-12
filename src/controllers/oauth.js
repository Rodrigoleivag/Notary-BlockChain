const express = require('express');
const passport = require('passport');
let GoogleStrategy;
try {
  GoogleStrategy = require('passport-google-oauth20').Strategy;
} catch (e) {
  GoogleStrategy = null;
}
const db = require('../db');

const router = express.Router();

if (GoogleStrategy && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL || '/auth/google/callback'
  }, async (accessToken, refreshToken, profile, cb) => {
  try {
    const email = profile.emails && profile.emails[0] && profile.emails[0].value;
    if (!email) return cb(null, false);
    let user = db.prepare('SELECT id,email,role FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user) {
      const stmt = db.prepare('INSERT INTO users (email, role, email_verified) VALUES (?,?,?)');
      const r = stmt.run(email.toLowerCase(), 'user', 1);
      user = { id: r.lastInsertRowid, email: email.toLowerCase(), role: 'user' };
    }
    return cb(null, user);
  } catch (err) {
    return cb(err);
  }
  }));

  router.get('/google', passport.authenticate('google', { scope: ['email', 'profile'] }));
  router.get('/google/callback', passport.authenticate('google', { session: false }), (req, res) => {
  // on success, create JWT and redirect to frontend with token
  const jwt = require('jsonwebtoken');
  const token = jwt.sign({ id: req.user.id, email: req.user.email, role: req.user.role }, process.env.JWT_SECRET || 'change_this_secret', { expiresIn: '24h' });
  const redirect = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/?token=${token}`;
  res.redirect(redirect);
  });
} else {
  // If GoogleStrategy not configured, return endpoints that inform the user
  router.get('/google', (req, res) => res.status(501).send('Google OAuth not configured'));
  router.get('/google/callback', (req, res) => res.status(501).send('Google OAuth not configured'));
}

module.exports = router;
