
/**
 * NetQuest – saveAttempt()
 *
 * Saves a player's attempt, calculates XP and stars, and unlocks
 * achievements inside one database transaction.
 *
 * XP rules:
 *   - XP is awarded only on the FIRST solve of a challenge.
 *   - Failed attempts deduct 10 XP, with a minimum of 50 XP.
 *   - Stars: 3 if accuracy >= 90, 2 if >= 70, else 1.
 *   - Stars are 0 when the challenge is not solved.
 *
 * PERFECT SCORE:
 *   - Challenge must be solved.
 *   - Accuracy must be exactly 100.
 *   - Mistakes must be exactly 0.
 *   - Missing accuracy or mistakes will NOT qualify.
 */

const XP_PENALTY = 10;
const XP_FLOOR = 50;

const db = require('../config/db');

function xpFor(reward, failedTries) {
  const floor = Math.min(XP_FLOOR, reward);
  return Math.max(floor, reward - XP_PENALTY * failedTries);
}

const clampPercent = (n) =>
  Math.max(0, Math.min(100, Math.round(Number(n))));

function starsFor(solved, accuracy) {
  if (!solved) return 0;
  return accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
}

async function topicStats(conn, userId, topicName) {
  const [[row]] = await conn.query(
    `SELECT COUNT(a.id) AS tries,
            COALESCE(ROUND(AVG(a.accuracy)), 0) AS accuracy,
            COUNT(DISTINCT CASE
              WHEN a.solved = 1 THEN a.challenge_id
            END) AS solved_count
       FROM attempts a
       JOIN challenges c ON c.id = a.challenge_id
       JOIN topics t ON t.id = c.topic_id
      WHERE a.user_id = ? AND t.name = ?`,
    [userId, topicName]
  );

  return {
    tries: Number(row.tries),
    accuracy: Number(row.accuracy),
    solvedCount: Number(row.solved_count)
  };
}

/**
 * Checks which achievement codes this attempt qualifies for.
 */
async function earnedCodes(
  conn,
  userId,
  challenge,
  solved,
  accuracy,
  mistakes
) {
  const codes = [];

  // FIRST FIX
  if (solved) {
    codes.push('first_fix');
  }

  // GATEWAY GURU
  if (solved && challenge.level_no === 2) {
    codes.push('gateway_guru');
  }

  // PERFECT SCORE
  // Must be solved with exactly 100% accuracy and zero mistakes.
  // Do not use rounded accuracy for this achievement.
  const perfectScore =
    solved === true &&
    accuracy != null &&
    Number.isFinite(Number(accuracy)) &&
    Number(accuracy) === 100 &&
    mistakes != null &&
    Number.isFinite(Number(mistakes)) &&
    Number(mistakes) === 0;

  if (perfectScore) {
    codes.push('perfect_score');
  }

  // SUBNET SLAYER
  const subnet = await topicStats(
    conn,
    userId,
    'Subnetting'
  );

  if (subnet.solvedCount >= 2) {
    codes.push('subnet_slayer');
  }

  // VLAN MASTER
  const vlans = await topicStats(
    conn,
    userId,
    'VLANs'
  );

  if (vlans.tries > 0 && vlans.accuracy >= 90) {
    codes.push('vlan_master');
  }

  // DNS DETECTIVE
  // Challenge 6 is the actual playable DNS Configuration challenge.
  // Use its ID because the database topic assignment may be incorrect.
  const [[dns]] = await conn.query(
    `SELECT COUNT(id) AS tries,
            COALESCE(ROUND(AVG(accuracy)), 0) AS accuracy
       FROM attempts
      WHERE user_id = ? AND challenge_id = 6`,
    [userId]
  );

  if (
    Number(dns.tries) > 0 &&
    Number(dns.accuracy) >= 90
  ) {
    codes.push('dns_detective');
  }

  return codes;
}

async function saveAttempt({
  userId,
  challengeId,
  solved,
  accuracy,
  submitted,
  timeSeconds,
  createdAt,
  mistakes
} = {}) {
  if (!userId) {
    throw new Error('saveAttempt: userId is required');
  }

  if (!challengeId) {
    throw new Error('saveAttempt: challengeId is required');
  }

  if (typeof solved !== 'boolean') {
    throw new Error(
      'saveAttempt: solved must be true or false'
    );
  }

  // Validate accuracy before using it.
  if (
    accuracy != null &&
    (
      !Number.isFinite(Number(accuracy)) ||
      Number(accuracy) < 0 ||
      Number(accuracy) > 100
    )
  ) {
    throw new Error(
      'saveAttempt: accuracy must be a number from 0 to 100'
    );
  }

  // Keep the existing default for ordinary attempt scoring.
  // Perfect Score still requires the original accuracy value.
  const acc = accuracy == null
    ? (solved ? 100 : 0)
    : clampPercent(accuracy);

  const stars = starsFor(solved, acc);

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [[challenge]] = await conn.query(
      `SELECT id, level_no, xp_reward
         FROM challenges
        WHERE id = ?`,
      [challengeId]
    );

    if (!challenge) {
      throw new Error(
        `saveAttempt: challenge ${challengeId} does not exist`
      );
    }

    // Check whether this player has already solved this challenge.
    const [prior] = await conn.query(
      `SELECT id
         FROM attempts
        WHERE user_id = ?
          AND challenge_id = ?
          AND solved = 1
        LIMIT 1 FOR UPDATE`,
      [userId, challengeId]
    );

    const firstSolve = solved && prior.length === 0;

    // Calculate XP only for the first successful solve.
    let failedAttempts = 0;
    let xpEarned = 0;

    if (firstSolve) {
      const [[f]] = await conn.query(
        `SELECT COUNT(*) AS n
           FROM attempts
          WHERE user_id = ?
            AND challenge_id = ?
            AND solved = 0`,
        [userId, challengeId]
      );

      failedAttempts =
        Number(f.n) +
        Math.max(0, Math.floor(Number(mistakes) || 0));

      xpEarned = xpFor(
        Number(challenge.xp_reward),
        failedAttempts
      );
    }

    // Save the attempt.
    const [ins] = await conn.query(
      `INSERT INTO attempts
        (user_id, challenge_id, submitted, solved, accuracy,
         xp_earned, stars, time_seconds, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        challengeId,
        submitted == null
          ? null
          : JSON.stringify(submitted),
        solved ? 1 : 0,
        acc,
        xpEarned,
        stars,
        timeSeconds == null
          ? null
          : Math.max(0, Math.round(timeSeconds)),
        createdAt || new Date()
      ]
    );

    // Check and insert achievements.
    const newAchievements = [];

    const codes = await earnedCodes(
      conn,
      userId,
      challenge,
      solved,
      accuracy,
      mistakes
    );

    for (const code of codes) {
      const [r] = await conn.query(
        `INSERT IGNORE INTO user_achievements
          (user_id, achievement_id)
         SELECT ?, id
           FROM achievements
          WHERE code = ?`,
        [userId, code]
      );

      if (r.affectedRows > 0) {
        const [[a]] = await conn.query(
          `SELECT title
             FROM achievements
            WHERE code = ?`,
          [code]
        );

        if (a) {
          newAchievements.push(a.title);
        }
      }
    }

    // Get the player's total XP.
    const [[tot]] = await conn.query(
      `SELECT COALESCE(SUM(xp_earned), 0) AS xp
         FROM attempts
        WHERE user_id = ?`,
      [userId]
    );

    await conn.commit();

    return {
      attemptId: ins.insertId,
      solved,
      accuracy: acc,
      stars,
      xpEarned,
      firstSolve,
      failedAttempts,
      xpPenalty: firstSolve
        ? Number(challenge.xp_reward) - xpEarned
        : 0,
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
