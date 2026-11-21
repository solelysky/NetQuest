const db = require('../config/db');

const clampPercent = (n) => Math.max(0, Math.min(100, Math.round(Number(n))));

function starsFor(solved, accuracy) {
  if (!solved) return 0;
  return accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
}

async function topicStats(conn, userId, topicName) {
  const [[row]] = await conn.query(
    `SELECT COUNT(a.id) AS tries,
            COALESCE(ROUND(AVG(a.accuracy)), 0) AS accuracy,
            COUNT(DISTINCT CASE WHEN a.solved = 1 THEN a.challenge_id END) AS solved_count
       FROM attempts a
       JOIN challenges c ON c.id = a.challenge_id
       JOIN topics t ON t.id = c.topic_id
      WHERE a.user_id = ? AND t.name = ?`, [userId, topicName]);
  return { tries: Number(row.tries), accuracy: Number(row.accuracy), solvedCount: Number(row.solved_count) };
}

async function earnedCodes(conn, userId, challenge, solved, accuracy) {
  const codes = [];
  if (solved) codes.push('first_fix');
  if (solved && challenge.level_no === 2) codes.push('gateway_guru');
  if (solved && accuracy === 100) codes.push('perfect_score');

  if ((await topicStats(conn, userId, 'Subnetting')).solvedCount >= 2) codes.push('subnet_slayer');

  const vlans = await topicStats(conn, userId, 'VLANs');
  if (vlans.tries > 0 && vlans.accuracy >= 90) codes.push('vlan_master');

  const dns = await topicStats(conn, userId, 'DNS / DHCP');
  if (dns.tries > 0 && dns.accuracy >= 90) codes.push('dns_detective');

  return codes;
}

async function saveAttempt({ userId, challengeId, solved, accuracy, submitted, timeSeconds, createdAt } = {}) {
  if (!userId) throw new Error('saveAttempt: userId is required');
  if (!challengeId) throw new Error('saveAttempt: challengeId is required');
  if (typeof solved !== 'boolean') throw new Error('saveAttempt: solved must be true or false');

  const acc = accuracy == null ? (solved ? 100 : 0) : clampPercent(accuracy);
  if (Number.isNaN(acc)) throw new Error('saveAttempt: accuracy must be a number from 0 to 100');
  const stars = starsFor(solved, acc);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[challenge]] = await conn.query(
      'SELECT id, level_no, xp_reward FROM challenges WHERE id = ?', [challengeId]);
    if (!challenge) throw new Error(`saveAttempt: challenge ${challengeId} does not exist`);

    const [prior] = await conn.query(
      'SELECT id FROM attempts WHERE user_id = ? AND challenge_id = ? AND solved = 1 LIMIT 1 FOR UPDATE',
      [userId, challengeId]);
    const firstSolve = solved && prior.length === 0;
    const xpEarned = firstSolve ? Math.round((challenge.xp_reward * acc) / 100) : 0;

    const [ins] = await conn.query(
      `INSERT INTO attempts (user_id, challenge_id, submitted, solved, accuracy, xp_earned, stars, time_seconds, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, challengeId,
       submitted == null ? null : JSON.stringify(submitted),
       solved ? 1 : 0, acc, xpEarned, stars,
       timeSeconds == null ? null : Math.max(0, Math.round(timeSeconds)),
       createdAt || new Date()]);

    const newAchievements = [];
    for (const code of await earnedCodes(conn, userId, challenge, solved, acc)) {
      const [r] = await conn.query(
        `INSERT IGNORE INTO user_achievements (user_id, achievement_id)
         SELECT ?, id FROM achievements WHERE code = ?`, [userId, code]);
      if (r.affectedRows > 0) {
        const [[a]] = await conn.query('SELECT title FROM achievements WHERE code = ?', [code]);
        newAchievements.push(a.title);
      }
    }

    const [[tot]] = await conn.query(
      'SELECT COALESCE(SUM(xp_earned), 0) AS xp FROM attempts WHERE user_id = ?', [userId]);

    await conn.commit();
    return {
      attemptId: ins.insertId,
      solved, accuracy: acc, stars, xpEarned, firstSolve,
      totalXp: Number(tot.xp),
      newAchievements
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { saveAttempt };