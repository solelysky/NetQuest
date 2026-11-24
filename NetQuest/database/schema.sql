-- =====================================================================
--  NetQuest database – structure
--  Works on MySQL 5.7+/8 and MariaDB 10.3+ (XAMPP includes MariaDB).
--
--  Safe to run more than once: it only creates what is missing and
--  never deletes data. To start completely fresh, run:
--      DROP DATABASE netquest;
--  and then run this file again.
-- =====================================================================

CREATE DATABASE IF NOT EXISTS netquest
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE netquest;

-- Networking topics shown in the dashboard progress bars
CREATE TABLE IF NOT EXISTS topics (
  id          TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(40)      NOT NULL,
  sort_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_topics_name (name)
) ENGINE=InnoDB;

-- Player accounts (fields match the registration form)
CREATE TABLE IF NOT EXISTS users (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name      VARCHAR(100) NOT NULL,
  username       VARCHAR(16)  NOT NULL,            -- username / in-game name (IGN)
  email          VARCHAR(255) NOT NULL,
  date_of_birth  DATE         NOT NULL,
  gender         ENUM('Male','Female','Non-binary','Prefer not to say') NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,            -- bcrypt hash, never the real password
  role           ENUM('player','admin') NOT NULL DEFAULT 'player',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at  DATETIME     NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

-- The troubleshooting levels
CREATE TABLE IF NOT EXISTS challenges (
  id          SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  level_no    TINYINT UNSIGNED  NOT NULL,
  title       VARCHAR(100)      NOT NULL,
  topic_id    TINYINT UNSIGNED  NOT NULL,
  difficulty  ENUM('Easy','Medium','Hard') NOT NULL,
  ticket      VARCHAR(255)      NOT NULL,           -- the message the player reads
  scenario    JSON              NOT NULL,           -- devices, links and the faulty settings
  solution    JSON              NOT NULL,           -- rules the Express backend checks
  xp_reward   SMALLINT UNSIGNED NOT NULL,
  created_at  DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_challenges_level (level_no),
  KEY idx_challenges_topic (topic_id),
  CONSTRAINT fk_challenges_topic FOREIGN KEY (topic_id) REFERENCES topics (id)
) ENGINE=InnoDB;

-- Every time a player submits a solution (solved or not)
CREATE TABLE IF NOT EXISTS attempts (
  id            INT UNSIGNED      NOT NULL AUTO_INCREMENT,
  user_id       INT UNSIGNED      NOT NULL,
  challenge_id  SMALLINT UNSIGNED NOT NULL,
  submitted     JSON              NULL,              -- what the player typed in
  solved        TINYINT(1)        NOT NULL DEFAULT 0,
  accuracy      TINYINT UNSIGNED  NOT NULL DEFAULT 0,  -- 0-100
  xp_earned     SMALLINT UNSIGNED NOT NULL DEFAULT 0,  -- only on the first solve
  stars         TINYINT UNSIGNED  NOT NULL DEFAULT 0,  -- 0-3
  time_seconds  SMALLINT UNSIGNED NULL,
  created_at    DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_attempts_user_time (user_id, created_at),
  KEY idx_attempts_user_challenge (user_id, challenge_id),
  KEY idx_attempts_challenge (challenge_id),
  CONSTRAINT fk_attempts_user      FOREIGN KEY (user_id)      REFERENCES users (id)      ON DELETE CASCADE,
  CONSTRAINT fk_attempts_challenge FOREIGN KEY (challenge_id) REFERENCES challenges (id) ON DELETE CASCADE,
  CONSTRAINT chk_attempts_accuracy CHECK (accuracy <= 100),
  CONSTRAINT chk_attempts_stars    CHECK (stars <= 3)
) ENGINE=InnoDB;

-- Badges that exist in the game
CREATE TABLE IF NOT EXISTS achievements (
  id           TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code         VARCHAR(30)      NOT NULL,
  title        VARCHAR(60)      NOT NULL,
  description  VARCHAR(160)     NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_achievements_code (code)
) ENGINE=InnoDB;

-- Which badges each player has unlocked
CREATE TABLE IF NOT EXISTS user_achievements (
  user_id         INT UNSIGNED     NOT NULL,
  achievement_id  TINYINT UNSIGNED NOT NULL,
  unlocked_at     DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, achievement_id),
  CONSTRAINT fk_ua_user        FOREIGN KEY (user_id)        REFERENCES users (id)        ON DELETE CASCADE,
  CONSTRAINT fk_ua_achievement FOREIGN KEY (achievement_id) REFERENCES achievements (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Player feedback and suggestions
CREATE TABLE IF NOT EXISTS feedback (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id             INT UNSIGNED NOT NULL,
  experience_rating   TINYINT UNSIGNED NOT NULL,
  difficulty_rating   TINYINT UNSIGNED NOT NULL,
  liked               TEXT NULL,
  suggestions         TEXT NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_feedback_user_time (user_id, created_at),
  CONSTRAINT fk_feedback_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_feedback_experience
    CHECK (experience_rating BETWEEN 1 AND 5),
  CONSTRAINT chk_feedback_difficulty
    CHECK (difficulty_rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;