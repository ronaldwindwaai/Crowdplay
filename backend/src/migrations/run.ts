import { pool } from '../config/database';
import { logger } from '../utils/logger';
import { up } from './001_initial_schema';

async function runMigrations() {
  try {
    logger.info('Running migrations...');

    // Check if migrations table exists
    const tableExists = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'migrations'
      );
    `);

    let migrationRan = false;
    if (tableExists.rows[0].exists) {
      const result = await pool.query(
        "SELECT * FROM migrations WHERE name = '001_initial_schema'"
      );
      migrationRan = result.rows.length > 0;
    }

    if (!migrationRan) {
      await up(pool);
      // Record migration (table is created by the migration itself)
      await pool.query(
        "INSERT INTO migrations (name) VALUES ('001_initial_schema')"
      );
      logger.info('Migration 001_initial_schema completed');
    } else {
      logger.info('Migration 001_initial_schema already ran, skipping');
    }

    logger.info('All migrations complete');
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed', error);
    process.exit(1);
  }
}

runMigrations();
