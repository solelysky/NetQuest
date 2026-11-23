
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
// CHALLENGE 5 VALIDATION
// No Address Given — DHCP Configuration
// ======================================

function validateChallenge5(answers) {
    const correctConfig = {
        network: '192.168.50.0',
        subnetMask: '255.255.255.0',
        defaultRouter: '192.168.50.1'
    };

    const expectedClients = {
        pc1IP: '192.168.50.21',
        pc2IP: '192.168.50.22',
        pc3IP: '192.168.50.23'
    };

    return {
        network:
            answers.network === correctConfig.network,

        subnetMask:
            answers.subnetMask === correctConfig.subnetMask,

        defaultRouter:
            answers.defaultRouter === correctConfig.defaultRouter,

        pc1IP:
            answers.pc1IP === expectedClients.pc1IP,

        pc1Gateway:
            answers.pc1Gateway === correctConfig.defaultRouter,

        pc2IP:
            answers.pc2IP === expectedClients.pc2IP,

        pc2Gateway:
            answers.pc2Gateway === correctConfig.defaultRouter,

        pc3IP:
            answers.pc3IP === expectedClients.pc3IP,

        pc3Gateway:
            answers.pc3Gateway === correctConfig.defaultRouter
    };
}


// ======================================
// CHALLENGE 6 VALIDATION
// Can't Find Website — DNS Configuration
// ======================================

function validateChallenge6(answers) {
    const correctDNS = '192.168.70.10';
    const correctWebsiteIP = '192.168.70.20';

    return {
        dhcpDnsServer:
            answers.dhcpDnsServer === correctDNS,

        pc1Dns:
            answers.pc1Dns === correctDNS,

        pc1Resolution:
            answers.pc1ResolvedIP === correctWebsiteIP,

        pc1Ping:
            answers.pc1PingVerified === true,

        pc2Dns:
            answers.pc2Dns === correctDNS,

        pc2Resolution:
            answers.pc2ResolvedIP === correctWebsiteIP,

        pc2Ping:
            answers.pc2PingVerified === true,

        pc3Dns:
            answers.pc3Dns === correctDNS,

        pc3Resolution:
            answers.pc3ResolvedIP === correctWebsiteIP,

        pc3Ping:
            answers.pc3PingVerified === true,

        dnsRecord:
            answers.dnsRecordIP === correctWebsiteIP
    };
}


// ======================================
// SUBMIT CHALLENGE
// ======================================

router.post('/:id/submit', async (req, res) => {

    const userId = req.session && req.session.userId;
    const challengeId = Number(req.params.id);

    // REQUIRE LOGIN
    if (!userId) {
        return res.status(401).json({
            message: 'Please sign in.'
        });
    }

    // VALIDATE CHALLENGE ID
    if (!Number.isInteger(challengeId) || challengeId < 1) {
        return res.status(400).json({
            message: 'Invalid challenge ID.'
        });
    }

    // ALLOW CHALLENGES 1–6
    if (![1, 2, 3, 4, 5, 6].includes(challengeId)) {
        return res.status(400).json({
            message: 'Validation for this challenge is not available yet.'
        });
    }

    const body = req.body || {};

    // SUPPORT BOTH DIRECT FIELDS AND { answers: {...} }
    const payload =
        body.answers &&
        typeof body.answers === 'object' &&
        !Array.isArray(body.answers)
            ? body.answers
            : body;

    const answers = {};


    // ----------------------------------
    // CHALLENGE 4 SUBMISSION
    // ----------------------------------

    if (challengeId === 4) {

        if (
            !Number.isInteger(payload.accessVlan) ||
            !Array.isArray(payload.trunkAllowedVlans) ||
            !payload.trunkAllowedVlans.every(Number.isInteger) ||
            !Number.isInteger(payload.mistakes) ||
            payload.mistakes < 0
        ) {
            return res.status(400).json({
                message: 'Invalid Challenge 4 submission.'
            });
        }

        answers.accessVlan = payload.accessVlan;
        answers.trunkAllowedVlans = payload.trunkAllowedVlans;
        answers.mistakes = payload.mistakes;
    }


    // ----------------------------------
    // CHALLENGE 5 SUBMISSION
    // ----------------------------------

    else if (challengeId === 5) {

        const requiredFields = [
            'network',
            'subnetMask',
            'defaultRouter',
            'pc1IP',
            'pc1Gateway',
            'pc2IP',
            'pc2Gateway',
            'pc3IP',
            'pc3Gateway'
        ];

        for (const field of requiredFields) {

            if (
                typeof payload[field] !== 'string' ||
                payload[field].trim() === ''
            ) {
                return res.status(400).json({
                    message: `Please provide a valid ${field} value.`
                });
            }

            answers[field] = payload[field].trim();
        }

        if (
            !Number.isInteger(payload.mistakes) ||
            payload.mistakes < 0
        ) {
            return res.status(400).json({
                message: 'Invalid Challenge 5 mistake count.'
            });
        }

        answers.mistakes = payload.mistakes;
    }


    // ----------------------------------
    // CHALLENGE 6 SUBMISSION
    // ----------------------------------

    else if (challengeId === 6) {

        // These fields must contain non-empty strings.
        const requiredStringFields = [
            'dhcpDnsServer',
            'pc1Dns',
            'pc2Dns',
            'pc3Dns',
            'dnsRecordIP'
        ];

        for (const field of requiredStringFields) {

            if (
                typeof payload[field] !== 'string' ||
                payload[field].trim() === ''
            ) {
                return res.status(400).json({
                    message: `Please provide a valid ${field} value.`
                });
            }

            answers[field] = payload[field].trim();
        }

        // Resolution fields may be empty if lookup
        // has not been performed yet.
        const resolutionFields = [
            'pc1ResolvedIP',
            'pc2ResolvedIP',
            'pc3ResolvedIP'
        ];

        for (const field of resolutionFields) {

            if (typeof payload[field] !== 'string') {
                return res.status(400).json({
                    message: `Please provide a valid ${field} value.`
                });
            }

            answers[field] = payload[field].trim();
        }

        const requiredBooleanFields = [
            'pc1PingVerified',
            'pc2PingVerified',
            'pc3PingVerified'
        ];

        for (const field of requiredBooleanFields) {

            if (typeof payload[field] !== 'boolean') {
                return res.status(400).json({
                    message: `Please provide a valid ${field} value.`
                });
            }

            answers[field] = payload[field];
        }

        if (
            !Number.isInteger(payload.mistakes) ||
            payload.mistakes < 0
        ) {
            return res.status(400).json({
                message: 'Invalid Challenge 6 mistake count.'
            });
        }

        answers.mistakes = payload.mistakes;
    }


    // ----------------------------------
    // CHALLENGES 1–3 SUBMISSION
    // ----------------------------------

    else {

        const requiredFields = challengeId === 3
            ? ['pc3IP', 'serverIP']
            : ['ip', 'mask', 'gateway'];

        for (const field of requiredFields) {

            if (
                typeof payload[field] !== 'string' ||
                payload[field].trim() === ''
            ) {
                return res.status(400).json({
                    message: `Please provide a valid ${field} value.`
                });
            }

            answers[field] = payload[field].trim();
        }
    }


    try {

        // CONFIRM CHALLENGE EXISTS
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
        // RUN APPROPRIATE VALIDATOR
        // ----------------------------------

        let fieldResults;

        if (challengeId === 1) {
            fieldResults = validateChallenge1(answers);

        } else if (challengeId === 2) {
            fieldResults = validateChallenge2(answers);

        } else if (challengeId === 3) {
            fieldResults = validateChallenge3(answers);

        } else if (challengeId === 4) {
            fieldResults = validateChallenge4(answers);

        } else if (challengeId === 5) {
            fieldResults = validateChallenge5(answers);

        } else {
            fieldResults = validateChallenge6(answers);
        }


        // ----------------------------------
        // CALCULATE ACCURACY
        // ----------------------------------

        const totalFields = Object.keys(fieldResults).length;

        const correctFields = Object.values(fieldResults)
            .filter(Boolean).length;

        const solved = correctFields === totalFields;

        let accuracy;


        if (challengeId === 4) {

            // CHALLENGE 4:
            // 150 STARTING XP
            // 10 XP PENALTY
            // 50 XP MINIMUM

            const remainingXP = Math.max(
                50,
                150 - (Math.min(answers.mistakes, 10) * 10)
            );

            accuracy = Math.round(
                (correctFields / totalFields) *
                (remainingXP / 150) *
                100
            );

        } else if (challengeId === 5 || challengeId === 6) {

            // CHALLENGES 5 AND 6:
            // 200 STARTING XP
            // 10 XP PENALTY
            // 100 XP MINIMUM

            const remainingXP = Math.max(
                100,
                200 - (Math.min(answers.mistakes, 10) * 10)
            );

            accuracy = Math.round(
                (correctFields / totalFields) *
                (remainingXP / 200) *
                100
            );

        } else {

            accuracy = Math.round(
                (correctFields / totalFields) * 100
            );
        }


        // ----------------------------------
        // SAVE ATTEMPT
        // ----------------------------------

        const saved = await saveAttempt({
            userId,
            challengeId,
            solved,
            accuracy,
            submitted: answers,
            mistakes: [4, 5, 6].includes(challengeId)
                ? answers.mistakes
                : 0
        });


        // ----------------------------------
        // SEND RESPONSE
        // ----------------------------------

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
