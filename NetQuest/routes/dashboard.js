
/**
 * NetQuest – dashboard API (reads the MySQL/MariaDB database)
 *   GET /api/dashboard  →  everything the dashboard page shows, for the signed-in player.
 */
const express = require('express');
const db = require('../config/db');

const router = express.Router();

const XP_PER_LEVEL = 250;
const RANKS = [
  { from: 1, title: 'Rookie' },
  { from: 3, title: 'Technician' },
  { from: 5, title: 'Engineer' },
  { from: 7, title: 'Architect' }
];

const rankFor = (level) => RANKS.filter((r) => level >= r.from).pop().title;
const num = (v) => Number(v) || 0;

async function getPlayerData(userId) {
  const [[user]] = await db.query(
    'SELECT username FROM users WHERE id = ?',
    [userId]
  );

  if (!user) return null;

  const [[totals]] = await db.query(
    `SELECT COALESCE(SUM(xp_earned), 0) AS xp,
            COALESCE(ROUND(AVG(accuracy)), 0) AS avg_accuracy
       FROM attempts
      WHERE user_id = ?`,
    [userId]
  );

  const [[done]] = await db.query(
    `SELECT COUNT(DISTINCT challenge_id) AS n
       FROM attempts
      WHERE user_id = ? AND solved = 1`,
    [userId]
  );

  const totalChallenges = 6;

  const [[stars]] = await db.query(
    `SELECT COALESCE(SUM(best), 0) AS n
       FROM (
         SELECT MAX(stars) AS best
           FROM attempts
          WHERE user_id = ?
          GROUP BY challenge_id
       ) t`,
    [userId]
  );

  const [[next]] = await db.query(
    `SELECT MIN(level_no) AS n
       FROM challenges
      WHERE id NOT IN (
        SELECT challenge_id
          FROM attempts
         WHERE user_id = ? AND solved = 1
      )`,
    [userId]
  );

  // TOPIC PROGRESS
  // Only include topics covered by the six playable challenges.
  // Subnetting is excluded because no current playable challenge uses it.
  const [topics] = await db.query(
    `SELECT t.name,
            COUNT(a.id) AS tries,
            COALESCE(ROUND(AVG(a.accuracy)), 0) AS accuracy
       FROM topics t
       LEFT JOIN challenges c
         ON (
           (t.name = 'IP Addressing' AND c.id IN (1, 2, 3))
           OR (t.name = 'VLANs' AND c.id = 4)
           OR (t.name = 'DNS / DHCP' AND c.id IN (5, 6))
         )
       LEFT JOIN attempts a
         ON a.challenge_id = c.id
        AND a.user_id = ?
      WHERE t.name IN ('IP Addressing', 'VLANs', 'DNS / DHCP')
      GROUP BY t.id, t.name, t.sort_order
      ORDER BY t.sort_order`,
    [userId]
  );

  const [trendRows] = await db.query(
    `SELECT accuracy
       FROM attempts
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT 8`,
    [userId]
  );

  const [history] = await db.query(
    `SELECT c.level_no AS level,
            c.title,
            t.name AS topic,
            IF(a.solved = 1, 'Solved', 'Failed') AS result,
            a.xp_earned AS xp,
            a.accuracy,
            a.created_at AS attempted_at
       FROM attempts a
       JOIN challenges c ON c.id = a.challenge_id
       JOIN topics t ON t.id = c.topic_id
      WHERE a.user_id = ?
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT 6`,
    [userId]
  );

  const [achievements] = await db.query(
    `SELECT ac.title,
            ac.description,
            (ua.user_id IS NOT NULL) AS unlocked
       FROM achievements ac
       LEFT JOIN user_achievements ua
         ON ua.achievement_id = ac.id
        AND ua.user_id = ?
      ORDER BY ac.id`,
    [userId]
  );

  const [board] = await db.query(
    `SELECT u.id,
            u.username,
            COALESCE(SUM(a.xp_earned), 0) AS xp
       FROM users u
       LEFT JOIN attempts a ON a.user_id = u.id
      GROUP BY u.id, u.username
      ORDER BY xp DESC, u.id ASC
      LIMIT 5`
  );

  const xp = num(totals.xp);

  let leaderboard = board.map((p, i) => ({
    rank: i + 1,
    username: p.username,
    xp: num(p.xp),
    you: p.id === userId
  }));

  if (!leaderboard.some((p) => p.you)) {
    const [[pos]] = await db.query(
      `SELECT COUNT(*) + 1 AS rank_no
         FROM (
           SELECT u.id,
                  COALESCE(SUM(a.xp_earned), 0) AS xp
             FROM users u
             LEFT JOIN attempts a ON a.user_id = u.id
            GROUP BY u.id
         ) x
        WHERE x.xp > ?`,
      [xp]
    );

    leaderboard.push({
      rank: num(pos.rank_no),
      username: user.username,
      xp,
      you: true
    });
  }

  const tried = topics.filter((t) => num(t.tries) > 0);

  const lowest = tried.length
    ? Math.min(...tried.map((t) => num(t.accuracy)))
    : null;

  return {
    username: user.username,
    xp,
    averageAccuracy: num(totals.avg_accuracy),
    completed: num(done.n),
    total: totalChallenges,
    stars: num(stars.n),
    nextChallenge: next.n === null ? totalChallenges : num(next.n),

    topics: topics.map((t) => ({
      name: t.name,
      accuracy: num(t.accuracy),
      weakest:
        lowest !== null &&
        num(t.tries) > 0 &&
        num(t.accuracy) === lowest
    })),

    trend: trendRows.map((r) => num(r.accuracy)).reverse(),

    history: history.map((h) => ({
      level: num(h.level),
      title: h.title,
      topic: h.topic,
      result: h.result,
      xp: num(h.xp),
      accuracy: num(h.accuracy),
      date: new Date(h.attempted_at).toISOString()
    })),

    achievements: achievements.map((a) => ({
      title: a.title,
      description: a.description,
      unlocked: !!num(a.unlocked)
    })),

    leaderboard
  };
}

router.get('/', async (req, res) => {
  const userId = req.session && req.session.userId;

  if (!userId) {
    return res.status(401).json({ message: 'Please sign in.' });
  }

  try {
    const d = await getPlayerData(userId);

    if (!d) {
      return res.status(401).json({ message: 'Please sign in.' });
    }

    const level = Math.floor(d.xp / XP_PER_LEVEL) + 1;

    res.set('Cache-Control', 'no-store');

    res.json({
      player: {
        username: d.username,
        level,
        rank: rankFor(level),
        xp: d.xp,
        xpIntoLevel: d.xp % XP_PER_LEVEL,
        xpPerLevel: XP_PER_LEVEL,
        stars: d.stars,
        starsMax: d.total * 3
      },

      progress: {
        completed: d.completed,
        total: d.total,
        averageAccuracy: d.averageAccuracy,
        nextChallenge: d.nextChallenge
      },

      topics: d.topics,
      trend: d.trend,
      history: d.history,
      achievements: d.achievements,
      leaderboard: d.leaderboard
    });

  } catch (err) {
    console.error('Dashboard error:', err);

    res.status(500).json({
      message: 'Could not load the dashboard.'
    });
  }
});

module.exports = router;
