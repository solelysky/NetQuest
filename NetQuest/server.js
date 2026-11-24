const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });   // finds .env no matter where you start the server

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
  cookie: { httpOnly: true, sameSite: 'lax' }     // add  secure: true  once you use https
}));

// API routes
app.use('/api/auth', require('./routes/auth'));               // register, sign in, sign out
app.use('/api/auth', require('./routes/auth-recovery'));      // forgot password
app.use('/api/dashboard', require('./routes/dashboard'));     // dashboard data
app.use('/api/history', require('./routes/history'));         // past attempts
app.use('/api/challenges', require('./routes/challenges'));
app.use('/api/feedback', require('./routes/feedback'));

// website files
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`NetQuest running at http://localhost:${PORT}`);
});