/**
 * Quick test:  node scripts/db-check.js
 * Tells you if the database connection works and what is inside it.
 */
const db = require('../config/db');

(async () => {
  try {
    await db.query('SELECT 1');
    console.log('✓ Connected to MySQL/MariaDB\n');
    for (const t of ['topics', 'challenges', 'achievements', 'users', 'attempts', 'user_achievements']) {
      const [[row]] = await db.query(`SELECT COUNT(*) AS n FROM ${t}`);
      console.log(`  ${t.padEnd(18)} ${row.n} rows`);
    }
    const [[c]] = await db.query('SELECT COUNT(*) AS n FROM challenges');
    if (!c.n) console.log('\n! No challenges yet. Run database/seed.sql first.');
  } catch (err) {
    console.error('✗ Database problem:', err.code || '', err.message);
    console.error('\nCheck: 1) MySQL/MariaDB is running  2) the .env DB_ settings  3) schema.sql was imported');
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
