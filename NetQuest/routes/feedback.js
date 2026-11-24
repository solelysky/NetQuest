
const express = require('express');
const db = require('../config/db');

const router = express.Router();

// Submit player feedback
router.post('/', async (req, res) => {
  const userId = req.session && req.session.userId;

  // Require an active player session
  if (!userId) {
    return res.status(401).json({
      message: 'Please sign in to submit feedback.'
    });
  }

  const {
    experienceRating,
    difficultyRating,
    liked,
    suggestions
  } = req.body;

  // Validate ratings
  const validRating = (value) =>
    Number.isInteger(value) && value >= 1 && value <= 5;

  if (
    !validRating(experienceRating) ||
    !validRating(difficultyRating)
  ) {
    return res.status(400).json({
      message: 'Please provide valid ratings from 1 to 5.'
    });
  }

  // Validate written feedback
  if (
    (liked !== undefined && typeof liked !== 'string') ||
    (suggestions !== undefined && typeof suggestions !== 'string')
  ) {
    return res.status(400).json({
      message: 'Invalid feedback format.'
    });
  }

  const likedText = (liked || '').trim();
  const suggestionsText = (suggestions || '').trim();

  if (likedText.length > 2000 || suggestionsText.length > 2000) {
    return res.status(400).json({
      message: 'Written feedback must not exceed 2,000 characters.'
    });
  }

  try {
    await db.query(
      `INSERT INTO feedback
        (user_id, experience_rating, difficulty_rating, liked, suggestions)
       VALUES (?, ?, ?, ?, ?)`,
      [
        userId,
        experienceRating,
        difficultyRating,
        likedText || null,
        suggestionsText || null
      ]
    );

    res.status(201).json({
      message: 'Thank you! Your feedback has been submitted successfully.'
    });

  } catch (err) {
    console.error('Feedback submission error:', err);

    res.status(500).json({
      message: 'Could not submit your feedback. Please try again.'
    });
  }
});

module.exports = router;
