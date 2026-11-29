
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const session = require('express-session');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// keeps players signed in
app.use(session({
  name: 'netquest.sid',
  secret: process.env.SESSION_SECRET || 'change-me-in-env',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax' }
}));

// API routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/auth', require('./routes/auth-recovery'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/history', require('./routes/history'));
app.use('/api/challenges', require('./routes/challenges'));
app.use('/api/feedback', require('./routes/feedback'));

// website files
app.use(express.static(path.join(__dirname, 'public')));

// Allow connections from other devices on the local network
app.listen(PORT, '0.0.0.0', () => {
  console.log(`NetQuest running at http://localhost:${PORT}`);
  console.log(`Network access: http://192.168.5.52:${PORT}`);
});
