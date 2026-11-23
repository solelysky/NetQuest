/**
 * NetQuest – saveAttempt()
 *
 * Cassidy calls this AFTER she has checked a player's answer.
 * It saves the attempt, works out XP and stars, and unlocks any badges the
 * player just earned, all in one database transaction.
 *
 *   const { saveAttempt } = require('../services/attempts');
 *
 *   const result = await saveAttempt({
 *     userId:      req.session.userId,
 *     challengeId: 2,
 *     solved:      true,            // did the answer pass? (true / false)
 *     accuracy:    90,              // 0-100 (optional: 100 if solved, 0 if not)
 *     submitted:   { gateway: '192.168.1.1' },   // optional: what the player typed
 *     timeSeconds: 74              // optional
 *   });
 *
 *   // result = {
 *   //   attemptId, solved, accuracy, stars (0-3),
 *   //   xpEarned,        // only on the FIRST solve of a challenge, else 0
 *   //   firstSolve,      // true / false
 *   //   failedAttempts,  // failed tries before the solve
 *   //   xpPenalty,       // XP lost because of them
 *   //   totalXp,         // player's XP after this attempt
 *   //   newAchievements  // e.g. ['First Fix', 'Gateway Guru']
 *   // }
 *
 * XP rules (first solve of a challenge only, later replays give 0):
 *   xp_earned = challenge.xp_reward - 10 for every failed attempt before the solve
 *   but never lower than 50 XP  (or the full reward, if the reward is below 50)
 *   Optional  mistakes: N  adds N more failed tries (for challenges that count
 *   wrong commands inside ONE submission, like the VLAN challenge).
 *   stars = 3 if accuracy >= 90, 2 if >= 70, else 1 (0 when not solved)
 */
const XP_PENALTY = 10;   // XP lost for each failed attempt
const XP_FLOOR = 50;     // a solved challenge never pays less than this
const db = require('../config/db');

function xpFor(reward, failedTries) {
  const floor = Math.min(XP_FLOOR, reward);
  return Math.max(floor, reward - XP_PENALTY * failedTries);
}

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

/** Works out which badge codes this attempt qualifies for (already-owned ones are skipped by INSERT IGNORE). */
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

async function saveAttempt({ userId, challengeId, solved, accuracy, submitted, timeSeconds, createdAt, mistakes } = {}) {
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

    // lock this player's earlier solves so two quick submits cannot both count as "first solve"
    const [prior] = await conn.query(
      'SELECT id FROM attempts WHERE user_id = ? AND challenge_id = ? AND solved = 1 LIMIT 1 FOR UPDATE',
      [userId, challengeId]);
    const firstSolve = solved && prior.length === 0;

    // failed attempts saved earlier for this challenge (+ any mistakes counted inside this submission)
    let failedAttempts = 0;
    let xpEarned = 0;
    if (firstSolve) {
      const [[f]] = await conn.query(
        'SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND challenge_id = ? AND solved = 0',
        [userId, challengeId]);
      failedAttempts = Number(f.n) + Math.max(0, Math.floor(Number(mistakes) || 0));
      xpEarned = xpFor(Number(challenge.xp_reward), failedAttempts);
    }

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
      failedAttempts,                                   // tries that cost XP (0 unless firstSolve)
      xpPenalty: firstSolve ? Number(challenge.xp_reward) - xpEarned : 0,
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