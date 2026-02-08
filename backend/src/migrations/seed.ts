import { pool, query } from '../config/database';
import { logger } from '../utils/logger';
import { generateId } from '../utils/helpers';

async function seed() {
  try {
    logger.info('Seeding database...');

    // Seed badges
    const badges = [
      { name: 'First Vote', description: 'Cast your first vote', icon: 'vote', category: 'voting', requirement_type: 'votes_count', requirement_value: 1 },
      { name: 'Prediction Pro', description: 'Vote on 50 predictions', icon: 'target', category: 'voting', requirement_type: 'votes_count', requirement_value: 50 },
      { name: 'Oracle', description: 'Get 10 correct predictions', icon: 'eye', category: 'accuracy', requirement_type: 'correct_predictions', requirement_value: 10 },
      { name: 'Streak Master', description: 'Maintain a 7-day streak', icon: 'flame', category: 'streak', requirement_type: 'current_streak', requirement_value: 7 },
      { name: 'Social Butterfly', description: 'Follow 20 users', icon: 'users', category: 'social', requirement_type: 'following_count', requirement_value: 20 },
      { name: 'Commentator', description: 'Post 25 comments', icon: 'message-circle', category: 'social', requirement_type: 'comments_count', requirement_value: 25 },
      { name: 'Trendsetter', description: 'Create a prediction with 100+ votes', icon: 'trending-up', category: 'creation', requirement_type: 'prediction_participants', requirement_value: 100 },
      { name: 'Rising Star', description: 'Reach Level 5', icon: 'star', category: 'level', requirement_type: 'level', requirement_value: 5 },
      { name: 'Champion', description: 'Reach Level 10', icon: 'trophy', category: 'level', requirement_type: 'level', requirement_value: 10 },
      { name: 'Legend', description: 'Reach Level 20', icon: 'crown', category: 'level', requirement_type: 'level', requirement_value: 20 },
    ];

    for (const badge of badges) {
      await query(
        `INSERT INTO badges (id, name, description, icon, category, requirement_type, requirement_value)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT DO NOTHING`,
        [generateId(), badge.name, badge.description, badge.icon, badge.category, badge.requirement_type, badge.requirement_value]
      );
    }
    logger.info(`Seeded ${badges.length} badges`);

    // Seed default leagues
    const now = new Date();
    const seasonEnd = new Date(now);
    seasonEnd.setMonth(seasonEnd.getMonth() + 3);

    const leagues = [
      { name: 'Namibia Predictions', description: 'National prediction league for Namibia', tier: 'gold', xp_multiplier: 1.5, max_members: 1000 },
      { name: 'Sports Forecasters', description: 'Predict sports outcomes', tier: 'silver', xp_multiplier: 1.3, max_members: 500 },
      { name: 'Political Pulse', description: 'Political prediction enthusiasts', tier: 'silver', xp_multiplier: 1.3, max_members: 500 },
      { name: 'Entertainment Oracle', description: 'Entertainment and pop culture predictions', tier: 'bronze', xp_multiplier: 1.1, max_members: 300 },
      { name: 'Tech Prophets', description: 'Technology and innovation predictions', tier: 'bronze', xp_multiplier: 1.1, max_members: 300 },
    ];

    for (const league of leagues) {
      await query(
        `INSERT INTO leagues (id, name, description, tier, xp_multiplier, max_members, season_start, season_end)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT DO NOTHING`,
        [generateId(), league.name, league.description, league.tier, league.xp_multiplier, league.max_members, now, seasonEnd]
      );
    }
    logger.info(`Seeded ${leagues.length} leagues`);

    logger.info('Seeding complete');
    process.exit(0);
  } catch (error) {
    logger.error('Seeding failed', error);
    process.exit(1);
  }
}

seed();
