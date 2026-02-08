import { Queue, Worker, QueueScheduler } from 'bullmq';
import { env } from '../config/env';
import { logger } from '../utils/logger';
import { predictionService } from '../services/predictionService';
import { gamificationService } from '../services/gamificationService';
import { aiService } from '../services/aiService';
import { leagueService } from '../services/leagueService';
import { query } from '../config/database';

const connection = {
  host: new URL(env.redis.url).hostname || 'localhost',
  port: parseInt(new URL(env.redis.url).port || '6379'),
};

// Create queues
export const trendingQueue = new Queue('trending', { connection });
export const streakQueue = new Queue('streaks', { connection });
export const aiPredictionsQueue = new Queue('ai-predictions', { connection });
export const leagueRankingsQueue = new Queue('league-rankings', { connection });
export const challengeResetQueue = new Queue('challenge-reset', { connection });

// Trending score worker (runs every 5 minutes)
const trendingWorker = new Worker(
  'trending',
  async () => {
    logger.info('Updating trending scores...');
    await predictionService.updateTrendingScores();
    logger.info('Trending scores updated');
  },
  { connection }
);

// Streak reset worker (runs daily at midnight)
const streakWorker = new Worker(
  'streaks',
  async () => {
    logger.info('Resetting inactive streaks...');
    const count = await gamificationService.resetStreaks();
    logger.info(`Reset ${count} streaks`);
  },
  { connection }
);

// AI prediction generation worker (runs daily at 6 AM)
const aiPredictionsWorker = new Worker(
  'ai-predictions',
  async () => {
    logger.info('Generating AI predictions...');
    const count = await aiService.generateDailyPredictions();
    logger.info(`Generated ${count} AI predictions`);
  },
  { connection }
);

// League rankings worker (runs every 15 minutes)
const leagueRankingsWorker = new Worker(
  'league-rankings',
  async () => {
    logger.info('Updating league rankings...');
    const leagues = await query<{ id: string }>('SELECT id FROM leagues');
    for (const league of leagues) {
      await leagueService.updateRankings(league.id);
    }
    logger.info(`Updated rankings for ${leagues.length} leagues`);
  },
  { connection }
);

// Set up error handlers
[trendingWorker, streakWorker, aiPredictionsWorker, leagueRankingsWorker].forEach((worker) => {
  worker.on('failed', (job, err) => {
    logger.error(`Job ${job?.name} failed`, err);
  });
});

// Schedule recurring jobs
export async function initJobs(): Promise<void> {
  try {
    // Update trending scores every 5 minutes
    await trendingQueue.add('update-trending', {}, {
      repeat: { every: 5 * 60 * 1000 },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    // Reset streaks at midnight
    await streakQueue.add('reset-streaks', {}, {
      repeat: { pattern: '0 0 * * *' },
      removeOnComplete: 5,
      removeOnFail: 3,
    });

    // Generate AI predictions at 6 AM
    await aiPredictionsQueue.add('generate-predictions', {}, {
      repeat: { pattern: '0 6 * * *' },
      removeOnComplete: 5,
      removeOnFail: 3,
    });

    // Update league rankings every 15 minutes
    await leagueRankingsQueue.add('update-rankings', {}, {
      repeat: { every: 15 * 60 * 1000 },
      removeOnComplete: 10,
      removeOnFail: 5,
    });

    logger.info('Job queues initialized');
  } catch (error) {
    logger.error('Failed to initialize job queues', error);
  }
}
