/**
 * NetQuest – history API (reads the MySQL/MariaDB database)
 *   GET /api/history                 -> the signed-in player's attempts, newest first
 *   GET /api/history?page=2          -> next page (15 per page)
 *   GET /api/history?result=solved   -> only solved (or  result=failed)
 */
const express = require('express');
const db = require('../config/db');

const router = express.Router();
const PAGE_SIZE = 15;

router.get('/', async (req, res) => {
  const userId = req.session && req.session.userId;
  if (!userId) return res.status(401).json({ message: 'Please sign in.' });

  const result = ['solved', 'failed'].includes(req.query.result) ? req.query.result : 'all';
  const where = 'a.user_id = ?' + (result === 'solved' ? ' AND a.solved = 1' : result === 'failed' ? ' AND a.solved = 0' : '');

  try {
    const [[count]] = await db.query(`SELECT COUNT(*) AS n FROM attempts a WHERE ${where}`, [userId]);
    const total = Number(count.n);
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), pages);

    const [rows] = await db.query(
      `SELECT a.id, c.level_no AS level, c.title, t.name AS topic, a.solved,
              a.accuracy, a.xp_earned AS xp, a.stars, a.time_seconds AS timeSeconds, a.created_at AS attemptedAt
         FROM attempts a
         JOIN challenges c ON c.id = a.challenge_id
         JOIN topics t ON t.id = c.topic_id
        WHERE ${where}
        ORDER BY a.created_at DESC, a.id DESC
        LIMIT ? OFFSET ?`,
      [userId, PAGE_SIZE, (page - 1) * PAGE_SIZE]);

    res.set('Cache-Control', 'no-store');
    res.json({
      total, page, pages, pageSize: PAGE_SIZE, result,
      rows: rows.map((r) => ({
        id: r.id,
        level: Number(r.level),
        title: r.title,
        topic: r.topic,
        result: r.solved ? 'Solved' : 'Failed',
        accuracy: Number(r.accuracy),
        xp: Number(r.xp),
        stars: Number(r.stars),
        timeSeconds: r.timeSeconds == null ? null : Number(r.timeSeconds),
        date: new Date(r.attemptedAt).toISOString()
      }))
    });
  } catch (err) {
    console.error('History error:', err);
    res.status(500).json({ message: 'Could not load your history.' });
  }
});

module.exports = router;