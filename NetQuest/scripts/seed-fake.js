/**
 * Fills the database with lots of fake players and attempts, for testing the
 * dashboard and leaderboard. It saves everything THROUGH saveAttempt(), so it
 * also tests that function.
 *
 *   node scripts/seed-fake.js          (20 players)
 *   node scripts/seed-fake.js 50       (50 players)
 *
 * Fake players are named fake_user_1, fake_user_2 ... (password: Password123).
 * Running it again wipes and rebuilds only the fake_user_* players.
 * Delete them before you go live:  DELETE FROM users WHERE username LIKE 'fake\_user\_%';
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const { saveAttempt } = require('../services/attempts');

const COUNT = Math.max(1, Number(process.argv[2]) || 20);
const DAY = 24 * 60 * 60 * 1000;
const rand = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

(async () => {
  try {
    const [challenges] = await db.query('SELECT id FROM challenges ORDER BY level_no');
    if (!challenges.length) throw new Error('No challenges found. Run database/seed.sql first.');

    await db.query("DELETE FROM users WHERE username LIKE 'fake\\_user\\_%'");
    const hash = await bcrypt.hash('Password123', 10);

    for (let i = 1; i <= COUNT; i++) {
      const username = `fake_user_${i}`;
      const [ins] = await db.query(
        `INSERT INTO users (full_name, username, email, date_of_birth, gender, password_hash)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [`Fake User ${i}`, username, `${username}@netquest.test`,
         `${rand(1998, 2007)}-0${rand(1, 9)}-1${rand(0, 9)}`, GENDERS[rand(0, 3)], hash]);

      // each fake player reaches a random level; every level takes 1-3 tries
      const reached = rand(1, challenges.length);
      let when = Date.now() - rand(5, 30) * DAY;
      for (const c of challenges.slice(0, reached)) {
        const tries = rand(1, 3);
        for (let t = 1; t <= tries; t++) {
          const solved = t === tries;                       // fails first, passes on the last try
          const accuracy = solved ? rand(70, 100) : rand(30, 69);
          when += rand(1, 6) * 60 * 60 * 1000;
          await saveAttempt({
            userId: ins.insertId, challengeId: c.id, solved, accuracy,
            timeSeconds: rand(30, 300), createdAt: new Date(when)
          });
        }
      }
      console.log('✓', username, `(${reached} levels)`);
    }
    console.log(`\nDone. ${COUNT} fake players created.`);
  } catch (err) {
    console.error('✗', err.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();