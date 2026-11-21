/**
 * OPTIONAL: adds a demo player with sample progress so the dashboard has something to show.
 *   node scripts/seed-demo.js
 *
 * Demo login →  username: PacketHunter_21   password: Password123
 * Delete these accounts before you go live.
 */
const bcrypt = require('bcryptjs');
const db = require('../config/db');

const PASSWORD = 'Password123';
const DAY = 24 * 60 * 60 * 1000;

// [level, solved, accuracy, daysAgo]
const range = (from, to, acc, startDays) =>
  Array.from({ length: to - from + 1 }, (_, i) => [from + i, 1, acc, startDays - i]);

const PLAYERS = [
  { username: 'PacketHunter_21', name: 'Demo Player', email: 'demo@netquest.test', dob: '2004-05-12', gender: 'Prefer not to say',
    badges: ['first_fix', 'gateway_guru', 'perfect_score', 'subnet_slayer'],
    attempts: [[1,1,100,9],[2,1,90,8],[3,0,60,7],[3,1,85,6],[4,1,78,5],[5,0,55,4],[5,1,80,3],[6,1,70,2],[7,0,40,1]] },
  { username: 'NullRoute',   name: 'Null Route',   email: 'nullroute@netquest.test',   dob: '2002-01-20', gender: 'Male',
    badges: ['first_fix','gateway_guru','perfect_score','subnet_slayer','vlan_master','dns_detective'], attempts: range(1, 8, 100, 20) },
  { username: 'SubnetSam',   name: 'Subnet Sam',   email: 'subnetsam@netquest.test',   dob: '2003-07-08', gender: 'Male',
    badges: ['first_fix','gateway_guru','subnet_slayer'], attempts: range(1, 7, 95, 15) },
  { username: 'VLANvixen',   name: 'Vlan Vixen',   email: 'vlanvixen@netquest.test',   dob: '2001-11-30', gender: 'Female',
    badges: ['first_fix','gateway_guru'], attempts: range(1, 5, 90, 12) },
  { username: 'GatewayGuy',  name: 'Gateway Guy',  email: 'gatewayguy@netquest.test',  dob: '2005-03-02', gender: 'Male',
    badges: ['first_fix'], attempts: range(1, 3, 80, 8) }
];

(async () => {
  try {
    const [challenges] = await db.query('SELECT id, level_no, xp_reward FROM challenges');
    if (!challenges.length) throw new Error('No challenges found. Run database/seed.sql first.');
    const byLevel = Object.fromEntries(challenges.map((c) => [c.level_no, c]));
    const hash = await bcrypt.hash(PASSWORD, 10);

    for (const p of PLAYERS) {
      await db.query(
        `INSERT IGNORE INTO users (full_name, username, email, date_of_birth, gender, password_hash)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [p.name, p.username, p.email, p.dob, p.gender, hash]);
      const [[u]] = await db.query('SELECT id FROM users WHERE username = ?', [p.username]);

      // start this demo player's progress from scratch so the script can be re-run
      await db.query('DELETE FROM attempts WHERE user_id = ?', [u.id]);
      await db.query('DELETE FROM user_achievements WHERE user_id = ?', [u.id]);

      const solvedBefore = new Set();
      let n = 0;
      for (const [level, solved, accuracy, daysAgo] of p.attempts) {
        const c = byLevel[level];
        const firstSolve = solved && !solvedBefore.has(level);
        if (solved) solvedBefore.add(level);
        const xp = firstSolve ? Math.round((c.xp_reward * accuracy) / 100) : 0;
        const stars = solved ? (accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1) : 0;
        const when = new Date(Date.now() - daysAgo * DAY + n++ * 60000);
        await db.query(
          `INSERT INTO attempts (user_id, challenge_id, solved, accuracy, xp_earned, stars, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [u.id, c.id, solved, accuracy, xp, stars, when]);
      }
      for (const code of p.badges) {
        await db.query(
          `INSERT IGNORE INTO user_achievements (user_id, achievement_id)
           SELECT ?, id FROM achievements WHERE code = ?`, [u.id, code]);
      }
      console.log('✓', p.username);
    }
    console.log(`\nDone. Sign in with  PacketHunter_21  /  ${PASSWORD}`);
  } catch (err) {
    console.error('✗', err.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
