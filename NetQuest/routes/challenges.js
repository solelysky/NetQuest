
/**
 * NETQUEST - CHALLENGES API
 *
 * GET  /api/challenges
 * GET  /api/challenges/:id
 * POST /api/challenges/:id/submit
 */

const express = require('express');
const db = require('../config/db');
const { saveAttempt } = require('../services/attempts');

const router = express.Router();


// ======================================
// GET ALL CHALLENGES
// ======================================

router.get('/', async (req, res) => {
    try {
        const [challenges] = await db.query(
            `SELECT id, level_no, title, topic_id,
                    difficulty, ticket, scenario, xp_reward
             FROM challenges
             ORDER BY level_no ASC`
        );

        res.set('Cache-Control', 'no-store');

        res.json({
            challenges: challenges.map(challenge => ({
                ...challenge,
                id: Number(challenge.id),
                level: Number(challenge.level_no),
                topicId: Number(challenge.topic_id),
                xpReward: Number(challenge.xp_reward),
                scenario: typeof challenge.scenario === 'string'
                    ? JSON.parse(challenge.scenario)
                    : challenge.scenario
            }))
        });

    } catch (err) {
        console.error('Get challenges error:', err);
        res.status(500).json({
            message: 'Could not load challenges.'
        });
    }
});


// ======================================
// GET ONE CHALLENGE
// ======================================

router.get('/:id', async (req, res) => {
    const challengeId = Number(req.params.id);

    if (!Number.isInteger(challengeId) || challengeId < 1) {
        return res.status(400).json({
            message: 'Invalid challenge ID.'
        });
    }

    try {
        const [[challenge]] = await db.query(
            `SELECT id, level_no, title, topic_id,
                    difficulty, ticket, scenario, xp_reward
             FROM challenges
             WHERE id = ?`,
            [challengeId]
        );

        if (!challenge) {
            return res.status(404).json({
                message: 'Challenge not found.'
            });
        }

        res.set('Cache-Control', 'no-store');

        res.json({
            challenge: {
                ...challenge,
                id: Number(challenge.id),
                level: Number(challenge.level_no),
                topicId: Number(challenge.topic_id),
                xpReward: Number(challenge.xp_reward),
                scenario: typeof challenge.scenario === 'string'
                    ? JSON.parse(challenge.scenario)
                    : challenge.scenario
            }
        });

    } catch (err) {
        console.error('Get challenge error:', err);
        res.status(500).json({
            message: 'Could not load challenge.'
        });
    }
});


// ======================================
// CHALLENGE 1 VALIDATION
// Connection Problem
// ======================================

function validateChallenge1(answers) {
    const correctAnswers = {
        ip: '192.168.1.10',
        mask: '255.255.255.0',
        gateway: '192.168.1.1'
    };

    const results = {
        ip: answers.ip === correctAnswers.ip,
        mask: answers.mask === correctAnswers.mask,
        gateway: answers.gateway === correctAnswers.gateway
    };

    return results;
}


// ======================================
// CHALLENGE 2 VALIDATION
// Wrong Address
// ======================================

function validateChallenge2(answers) {
    const correctAnswers = {
        ip: '10.0.0.10',
        mask: '255.255.255.0',
        gateway: '10.0.0.1'
    };

    const results = {
        ip: answers.ip === correctAnswers.ip,
        mask: answers.mask === correctAnswers.mask,
        gateway: answers.gateway === correctAnswers.gateway
    };

    return results;
}


// ======================================
// CHALLENGE 3 VALIDATION
// Address Clash
// ======================================

function isValidAvailableIP(ip, otherIP) {
    const pattern = /^192\.168\.5\.(\d{1,3})$/;
    const match = ip.match(pattern);

    if (!match) {
        return false;
    }

    const lastOctet = Number(match[1]);

    // Exclude network and broadcast addresses
    if (lastOctet < 2 || lastOctet > 254) {
        return false;
    }

    // Already occupied addresses
    const occupiedIPs = [
        '192.168.5.1',  // Router
        '192.168.5.10', // PC-1
        '192.168.5.20', // PC-2
        '192.168.5.30'  // PC-4
    ];

    if (occupiedIPs.includes(ip)) {
        return false;
    }

    // Prevent PC-3 and Server from sharing an address
    if (ip === otherIP) {
        return false;
    }

    return true;
}


function validateChallenge3(answers) {
    const pc3IP = answers.pc3IP;
    const serverIP = answers.serverIP;

    return {
        pc3IP: isValidAvailableIP(pc3IP, serverIP),
        serverIP: isValidAvailableIP(serverIP, pc3IP)
    };
}


// ======================================
// SUBMIT CHALLENGE
// ======================================

router.post('/:id/submit', async (req, res) => {
    const userId = req.session && req.session.userId;
    const challengeId = Number(req.params.id);

    // Require login
    if (!userId) {
        return res.status(401).json({
            message: 'Please sign in.'
        });
    }

    // Validate challenge ID
    if (!Number.isInteger(challengeId) || challengeId < 1) {
        return res.status(400).json({
            message: 'Invalid challenge ID.'
        });
    }

    // Only Challenges 1-3 are implemented for now
    if (![1, 2, 3].includes(challengeId)) {
        return res.status(400).json({
            message: 'Validation for this challenge is not available yet.'
        });
    }

    const body = req.body || {};

    // Check required input fields
    const requiredFields = challengeId === 3
        ? ['pc3IP', 'serverIP']
        : ['ip', 'mask', 'gateway'];

    for (const field of requiredFields) {
        if (
            typeof body[field] !== 'string' ||
            body[field].trim() === ''
        ) {
            return res.status(400).json({
                message: `Please provide a valid ${field} value.`
            });
        }
    }

    // Normalize submitted answers
    const answers = {};

    for (const field of requiredFields) {
        answers[field] = body[field].trim();
    }

    try {
        // Confirm that the challenge exists in the database
        const [[challenge]] = await db.query(
            'SELECT id FROM challenges WHERE id = ?',
            [challengeId]
        );

        if (!challenge) {
            return res.status(404).json({
                message: 'Challenge not found in the database.'
            });
        }

        // Run the appropriate validator
        let fieldResults;

        if (challengeId === 1) {
            fieldResults = validateChallenge1(answers);
        } else if (challengeId === 2) {
            fieldResults = validateChallenge2(answers);
        } else {
            fieldResults = validateChallenge3(answers);
        }

        // Calculate accuracy from the validated fields
        const totalFields = Object.keys(fieldResults).length;

        const correctFields = Object.values(fieldResults)
            .filter(Boolean).length;

        const accuracy = Math.round(
            (correctFields / totalFields) * 100
        );

        const solved = correctFields === totalFields;

        // Save attempt through Mark's existing service
        const saved = await saveAttempt({
            userId,
            challengeId,
            solved,
            accuracy,
            submitted: answers
        });

        res.set('Cache-Control', 'no-store');

        res.json({
            correct: solved,
            accuracy,
            fieldResults,
            xp: saved.xpEarned,
            totalXp: saved.totalXp,
            stars: saved.stars,
            feedback: solved
                ? 'Challenge solved!'
                : 'Some network configurations are incorrect.',
            newAchievements: saved.newAchievements
        });

    } catch (err) {
        console.error('Submit challenge error:', err);

        res.status(500).json({
            message: 'Could not submit challenge.'
        });
    }
});


// ======================================
// EXPORT ROUTER
// ======================================

module.exports = router;
