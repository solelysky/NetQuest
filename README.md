# NetQuest

A web game where players fix network problems (IP, gateway, VLAN, DHCP, DNS) and earn XP.

## Team
- Cassidy: Game Builder (game screens, challenges, answer checking)
- Mark: Player & Dashboard Builder (login, database, dashboard, reports)

## The 6 Challenges

| # | Title | Topic | Problem the player fixes | XP |
|---|-------|-------|--------------------------|----|
| 1 | Connection Problem | IP Addressing | Wrong default gateway | 100 |
| 2 | Wrong Address | IP Addressing | Wrong IP address or subnet mask | 100 |
| 3 | Address Clash | IP Addressing | Two PCs have the same IP | 150 |
| 4 | Wrong Network | VLANs | PC is in the wrong VLAN | 150 |
| 5 | No Address Given | DNS/DHCP | DHCP not working | 200 |
| 6 | Can't Find Website | DNS/DHCP | Wrong DNS server | 200 |

## Database Tables

**users**
| Column | Meaning |
|--------|---------|
| id | unique number for each player |
| username | player name |
| email | player email |
| password_hash | scrambled password (never plain text) |
| total_xp | all XP earned |

**attempts**
| Column | Meaning |
|--------|---------|
| id | unique number for each try |
| user_id | which player made it |
| challenge_id | which challenge (1-6) |
| is_correct | true or false |
| xp_earned | XP given for this try |
| created_at | date and time |

## API Endpoints

| Endpoint | Who builds it | What you send | What you get back |
|----------|---------------|---------------|-------------------|
| `POST /api/auth/register` | Mark | username, email, password | `{ success: true }` |
| `POST /api/auth/login` | Mark | email, password | `{ token, user }` |
| `GET /api/challenges` | Cassidy | nothing | list of challenges (id, title, topic, xp) |
| `GET /api/challenges/:id` | Cassidy | nothing | challenge details (ticket text, devices, config) |
| `POST /api/challenges/:id/submit` | Cassidy | `{ ip, mask, gateway }` | `{ correct, xp, feedback }` |
| `GET /api/dashboard` | Mark | nothing | `{ totalXp, completed, accuracy, topics }` |
| `GET /api/history` | Mark | nothing | list of past attempts |
| `GET /api/leaderboard` | Mark | nothing | top players by XP |

## How the two parts connect
When a player submits an answer, Cassidy's code checks it, then calls Mark's
`saveAttempt(userId, challengeId, correct, xp)` to save the result and add XP.