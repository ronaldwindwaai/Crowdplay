import { query, queryOne } from '../config/database';
import { cacheGet, cacheSet, cacheDel, redis } from '../config/redis';
import { generateId, calculateLevel, xpForLevel } from '../utils/helpers';
import { User, Badge, DailyChallenge } from '../types';
import { logger } from '../utils/logger';

export class GamificationService {
  // Calculate XP for a vote based on user's streak and league
  async calculateVoteXP(userId: string): Promise<number> {
    const user = await queryOne<User>(
      'SELECT current_streak FROM users WHERE id = $1',
      [userId]
    );
    if (!user) return 5;

    let baseXP = 5;

    // Streak multiplier
    if (user.current_streak >= 14) baseXP *= 1.5;
    else if (user.current_streak >= 7) baseXP *= 1.25;
    else if (user.current_streak >= 3) baseXP *= 1.1;

    // League multiplier
    const league = await queryOne<{ xp_multiplier: number }>(
      `SELECT l.xp_multiplier FROM league_members lm
       JOIN leagues l ON lm.league_id = l.id
       WHERE lm.user_id = $1
       ORDER BY l.xp_multiplier DESC
       LIMIT 1`,
      [userId]
    );

    if (league) {
      baseXP *= league.xp_multiplier;
    }

    return Math.round(baseXP);
  }

  // Award XP to user
  async awardXP(userId: string, amount: number, reason: string, client?: any): Promise<{ newXP: number; newLevel: number; leveledUp: boolean }> {
    const db = client || { query: async (text: string, params: any[]) => (await query(text, params)) };

    const result = await db.query(
      'UPDATE users SET xp = xp + $1 WHERE id = $2 RETURNING xp, level',
      [amount, userId]
    );

    const rows = client ? result.rows : result;
    const newXP = rows[0]?.xp || 0;
    const newLevel = calculateLevel(newXP);
    const oldLevel = rows[0]?.level || 0;
    const leveledUp = newLevel > oldLevel;

    if (leveledUp) {
      await db.query(
        'UPDATE users SET level = $1 WHERE id = $2',
        [newLevel, userId]
      );
    }

    // Update league XP if in a league
    await db.query(
      'UPDATE league_members SET xp_in_league = xp_in_league + $1 WHERE user_id = $2',
      [amount, userId]
    );

    logger.debug(`XP awarded: ${amount} to user ${userId} for ${reason}. Total: ${newXP}, Level: ${newLevel}`);

    return { newXP, newLevel, leveledUp };
  }

  // Check and unlock badges
  async checkBadgeUnlocks(userId: string, action: string, client?: any): Promise<any[]> {
    const db = client || { query: async (text: string, params: any[]) => (await query(text, params)) };

    const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    const userData = (client ? user.rows : user)[0];
    if (!userData) return [];

    // Get all badges not yet earned
    const unearned = await db.query(
      `SELECT b.* FROM badges b
       WHERE b.id NOT IN (SELECT badge_id FROM user_badges WHERE user_id = $1)`,
      [userId]
    );
    const unearnedBadges = client ? unearned.rows : unearned;

    const unlocked: any[] = [];

    for (const badge of unearnedBadges) {
      let shouldUnlock = false;

      switch (badge.requirement_type) {
        case 'votes_count': {
          const countResult = await db.query(
            'SELECT COUNT(*) as count FROM votes WHERE user_id = $1',
            [userId]
          );
          const count = parseInt((client ? countResult.rows : countResult)[0]?.count || '0');
          shouldUnlock = count >= badge.requirement_value;
          break;
        }
        case 'correct_predictions':
          shouldUnlock = userData.correct_predictions >= badge.requirement_value;
          break;
        case 'current_streak':
          shouldUnlock = userData.current_streak >= badge.requirement_value;
          break;
        case 'following_count':
          shouldUnlock = userData.following_count >= badge.requirement_value;
          break;
        case 'level':
          shouldUnlock = userData.level >= badge.requirement_value;
          break;
        case 'comments_count': {
          const commentResult = await db.query(
            'SELECT COUNT(*) as count FROM comments WHERE user_id = $1',
            [userId]
          );
          const commentCount = parseInt((client ? commentResult.rows : commentResult)[0]?.count || '0');
          shouldUnlock = commentCount >= badge.requirement_value;
          break;
        }
        case 'prediction_participants': {
          const predResult = await db.query(
            'SELECT MAX(participants_count) as max_p FROM predictions WHERE creator_id = $1',
            [userId]
          );
          const maxP = parseInt((client ? predResult.rows : predResult)[0]?.max_p || '0');
          shouldUnlock = maxP >= badge.requirement_value;
          break;
        }
      }

      if (shouldUnlock) {
        await db.query(
          'INSERT INTO user_badges (id, user_id, badge_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
          [generateId(), userId, badge.id]
        );
        unlocked.push(badge);
      }
    }

    return unlocked;
  }

  // Generate daily challenges for a user
  async generateDailyChallenges(userId: string): Promise<DailyChallenge[]> {
    const user = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1',
      [userId]
    );
    if (!user) return [];

    const today = new Date().toISOString().split('T')[0];

    // Check if challenges already exist for today
    const existing = await query<DailyChallenge>(
      'SELECT * FROM daily_challenges WHERE user_id = $1 AND date = $2',
      [userId, today]
    );
    if (existing.length > 0) return existing;

    const primaryInterest = user.interests[0] || 'General';

    const challenges = [
      {
        type: 'vote_category',
        description: `Vote on 3 ${primaryInterest} predictions`,
        category: primaryInterest,
        target: 3,
        xp_reward: 50,
      },
      {
        type: 'comment',
        description: 'Comment on 5 predictions',
        category: null,
        target: 5,
        xp_reward: 30,
      },
      {
        type: 'streak',
        description: 'Maintain your daily streak',
        category: null,
        target: 1,
        xp_reward: 25,
      },
    ];

    const created: DailyChallenge[] = [];
    for (const challenge of challenges) {
      const rows = await query<DailyChallenge>(
        `INSERT INTO daily_challenges (id, user_id, type, description, category, target, xp_reward, date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [generateId(), userId, challenge.type, challenge.description, challenge.category, challenge.target, challenge.xp_reward, today]
      );
      created.push(rows[0]);
    }

    return created;
  }

  // Update challenge progress
  async updateChallengeProgress(userId: string, actionType: string, category?: string, client?: any): Promise<void> {
    const db = client || { query: async (text: string, params: any[]) => (await query(text, params)) };
    const today = new Date().toISOString().split('T')[0];

    let challengeType: string;
    switch (actionType) {
      case 'vote':
        challengeType = 'vote_category';
        break;
      case 'comment':
        challengeType = 'comment';
        break;
      default:
        return;
    }

    // Update matching challenges
    const challenges = await db.query(
      `SELECT * FROM daily_challenges
       WHERE user_id = $1 AND date = $2 AND type = $3 AND completed = false`,
      [userId, today, challengeType]
    );

    const rows = client ? challenges.rows : challenges;
    for (const challenge of rows) {
      // For category-specific challenges, check category match
      if (challenge.category && category && challenge.category !== category) continue;

      const newProgress = challenge.progress + 1;
      const completed = newProgress >= challenge.target;

      await db.query(
        'UPDATE daily_challenges SET progress = $1, completed = $2 WHERE id = $3',
        [newProgress, completed, challenge.id]
      );

      if (completed) {
        await this.awardXP(userId, challenge.xp_reward, 'challenge_completed', client || undefined);
      }
    }
  }

  // Get global leaderboard
  async getLeaderboard(page: number = 1, limit: number = 50): Promise<User[]> {
    const cacheKey = `leaderboard:global:${page}`;
    const cached = await cacheGet<User[]>(cacheKey);
    if (cached) return cached;

    const offset = (page - 1) * limit;
    const users = await query<User>(
      `SELECT id, display_name, avatar_url, xp, level, current_streak, correct_predictions
       FROM users
       WHERE is_active = true
       ORDER BY xp DESC
       LIMIT $1 OFFSET $2`,
      [limit, offset]
    );

    await cacheSet(cacheKey, users, 900); // 15 min cache
    return users;
  }

  // Reset streaks for inactive users (daily cron)
  async resetStreaks(): Promise<number> {
    const result = await query(
      `UPDATE users SET current_streak = 0
       WHERE is_active = true
         AND last_prediction_date IS NOT NULL
         AND last_prediction_date < CURRENT_DATE - 1
         AND current_streak > 0
       RETURNING id`
    );
    return result.length;
  }
}

export const gamificationService = new GamificationService();
