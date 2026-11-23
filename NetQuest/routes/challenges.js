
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

    return {
        ip: answers.ip === correctAnswers.ip,
        mask: answers.mask === correctAnswers.mask,
        gateway: answers.gateway === correctAnswers.gateway
    };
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

    return {
        ip: answers.ip === correctAnswers.ip,
        mask: answers.mask === correctAnswers.mask,
        gateway: answers.gateway === correctAnswers.gateway
    };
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

    if (lastOctet < 2 || lastOctet > 254) {
        return false;
    }

    const occupiedIPs = [
        '192.168.5.1',
        '192.168.5.10',
        '192.168.5.20',
        '192.168.5.30'
    ];

    if (occupiedIPs.includes(ip)) {
        return false;
    }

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
// CHALLENGE 4 VALIDATION
// Wrong Network — VLAN Configuration
// ======================================

function validateChallenge4(answers) {
    const accessPortCorrect = answers.accessVlan === 20;

    const expectedVlans = [10, 20, 30];

    const submittedVlans = Array.isArray(answers.trunkAllowedVlans)
        ? answers.trunkAllowedVlans
            .map(Number)
            .sort((a, b) => a - b)
        : [];

    const trunkCorrect =
        JSON.stringify(submittedVlans) ===
        JSON.stringify(expectedVlans);

    return {
        accessPort: accessPortCorrect,
        trunk: trunkCorrect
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

    // Allow Challenges 1–4
    if (![1, 2, 3, 4].includes(challengeId)) {
        return res.status(400).json({
            message: 'Validation for this challenge is not available yet.'
        });
    }

    const body = req.body || {};
    const answers = {};

    // ----------------------------------
    // Validate submitted fields
    // ----------------------------------

    if (challengeId === 4) {

        if (
            !Number.isInteger(body.accessVlan) ||
            !Array.isArray(body.trunkAllowedVlans) ||
            !body.trunkAllowedVlans.every(Number.isInteger) ||
            !Number.isInteger(body.mistakes) ||
            body.mistakes < 0
        ) {
            return res.status(400).json({
                message: 'Invalid Challenge 4 submission.'
            });
        }

        answers.accessVlan = body.accessVlan;
        answers.trunkAllowedVlans = body.trunkAllowedVlans;
        answers.mistakes = body.mistakes;

    } else {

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

            answers[field] = body[field].trim();
        }
    }

    try {
        // Confirm challenge exists
        const [[challenge]] = await db.query(
            'SELECT id FROM challenges WHERE id = ?',
            [challengeId]
        );

        if (!challenge) {
            return res.status(404).json({
                message: 'Challenge not found in the database.'
            });
        }

        // ----------------------------------
        // Run appropriate validator
        // ----------------------------------

        let fieldResults;

        if (challengeId === 1) {
            fieldResults = validateChallenge1(answers);
        } else if (challengeId === 2) {
            fieldResults = validateChallenge2(answers);
        } else if (challengeId === 3) {
            fieldResults = validateChallenge3(answers);
        } else {
            fieldResults = validateChallenge4(answers);
        }

        // ----------------------------------
        // Calculate accuracy
        // ----------------------------------

        const totalFields = Object.keys(fieldResults).length;

        const correctFields = Object.values(fieldResults)
            .filter(Boolean).length;

        const solved = correctFields === totalFields;

        let accuracy;

        if (challengeId === 4) {

            // Challenge 4 starts at 150 XP.
            // Each incorrect command deducts 10 XP.
            // Remaining XP cannot fall below 50.

            const remainingXP = Math.max(
                50,
                150 - (Math.min(answers.mistakes, 10) * 10)
            );

            // Accuracy reflects both configuration correctness
            // and the player's remaining XP.

            accuracy = Math.round(
                (correctFields / totalFields) *
                (remainingXP / 150) *
                100
            );

        } else {

            accuracy = Math.round(
                (correctFields / totalFields) * 100
            );

        }

        // ----------------------------------
        // Save attempt through existing service
        // ----------------------------------

        const saved = await saveAttempt({
            userId,
            challengeId,
            solved,
            accuracy,
            submitted: answers,
            mistakes: challengeId === 4 ? answers.mistakes : 0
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
