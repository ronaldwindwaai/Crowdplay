import { pool } from '../config/database';
import { logger } from '../utils/logger';
import { down } from './001_initial_schema';

async function rollback() {
  try {
    logger.info('Rolling back migrations...');
    await down(pool);
    logger.info('Rollback complete');
    process.exit(0);
  } catch (error) {
    logger.error('Rollback failed', error);
    process.exit(1);
  }
}

rollback();
