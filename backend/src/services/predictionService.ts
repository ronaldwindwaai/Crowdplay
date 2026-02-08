import { query, queryOne, transaction } from '../config/database';
import { cacheGet, cacheSet, cacheDel, redis } from '../config/redis';
import { generateId, paginate, calculateTrendingScore } from '../utils/helpers';
import { NotFoundError, BadRequestError, ConflictError } from '../utils/errors';
import { Prediction, PredictionOption, Vote } from '../types';
import { gamificationService } from './gamificationService';

export class PredictionService {
  async create(
    creatorId: string,
    data: {
      question: string;
      category: string;
      options: string[];
      endsAt: Date;
      type: 'public' | 'private';
      disputeMethod: 'automatic' | 'community';
    }
  ): Promise<Prediction & { options: PredictionOption[] }> {
    if (data.options.length < 2 || data.options.length > 6) {
      throw new BadRequestError('Predictions must have 2-6 options');
    }

    return transaction(async (client) => {
      const predictionId = generateId();

      // Create prediction
      const predResult = await client.query(
        `INSERT INTO predictions (id, creator_id, question, category, type, dispute_method, ends_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [predictionId, creatorId, data.question, data.category, data.type, data.disputeMethod, data.endsAt]
      );

      // Create options
      const options: PredictionOption[] = [];
      for (let i = 0; i < data.options.length; i++) {
        const optResult = await client.query(
          `INSERT INTO prediction_options (id, prediction_id, text, display_order)
           VALUES ($1, $2, $3, $4)
           RETURNING *`,
          [generateId(), predictionId, data.options[i], i]
        );
        options.push(optResult.rows[0]);
      }

      // Update user predictions count
      await client.query(
        'UPDATE users SET predictions_count = predictions_count + 1 WHERE id = $1',
        [creatorId]
      );

      // Award creator XP
      await gamificationService.awardXP(creatorId, 10, 'prediction_created', client);

      return { ...predResult.rows[0], options };
    });
  }

  async getById(predictionId: string): Promise<Prediction & { options: PredictionOption[]; creator: any }> {
    const prediction = await queryOne<Prediction>(
      'SELECT * FROM predictions WHERE id = $1',
      [predictionId]
    );

    if (!prediction) throw new NotFoundError('Prediction');

    const options = await query<PredictionOption>(
      'SELECT * FROM prediction_options WHERE prediction_id = $1 ORDER BY display_order',
      [predictionId]
    );

    const creator = await queryOne(
      'SELECT id, display_name, avatar_url, level FROM users WHERE id = $1',
      [prediction.creator_id]
    );

    return { ...prediction, options, creator };
  }

  async getFeed(params: {
    filter: 'trending' | 'public' | 'private' | 'my' | 'following';
    category?: string;
    userId?: string;
    page: number;
    limit: number;
  }): Promise<{ predictions: any[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(params.page, params.limit);
    let whereClause = "p.status = 'active'";
    const queryParams: any[] = [];
    let paramIndex = 1;

    switch (params.filter) {
      case 'public':
        whereClause += " AND p.type = 'public'";
        break;
      case 'private':
        whereClause += " AND p.type = 'private'";
        break;
      case 'my':
        if (!params.userId) throw new BadRequestError('User ID required for "my" filter');
        whereClause += ` AND p.creator_id = $${paramIndex++}`;
        queryParams.push(params.userId);
        break;
      case 'following':
        if (!params.userId) throw new BadRequestError('User ID required for "following" filter');
        whereClause += ` AND p.creator_id IN (SELECT following_id FROM follows WHERE follower_id = $${paramIndex++})`;
        queryParams.push(params.userId);
        break;
      case 'trending':
      default:
        break;
    }

    if (params.category) {
      whereClause += ` AND p.category = $${paramIndex++}`;
      queryParams.push(params.category);
    }

    const orderBy = params.filter === 'trending'
      ? 'p.trending_score DESC, p.created_at DESC'
      : 'p.created_at DESC';

    queryParams.push(safeLimit + 1, offset);

    const predictions = await query(
      `SELECT p.*, u.display_name as creator_name, u.avatar_url as creator_avatar, u.level as creator_level,
        json_agg(json_build_object('id', po.id, 'text', po.text, 'vote_count', po.vote_count, 'vote_percentage', po.vote_percentage, 'display_order', po.display_order) ORDER BY po.display_order) as options
       FROM predictions p
       JOIN users u ON p.creator_id = u.id
       JOIN prediction_options po ON po.prediction_id = p.id
       WHERE ${whereClause}
       GROUP BY p.id, u.display_name, u.avatar_url, u.level
       ORDER BY ${orderBy}
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      queryParams
    );

    const hasMore = predictions.length > safeLimit;
    return { predictions: predictions.slice(0, safeLimit), hasMore };
  }

  async vote(
    userId: string,
    predictionId: string,
    optionId: string
  ): Promise<{
    xpEarned: number;
    voteCounts: PredictionOption[];
    badgesUnlocked: any[];
  }> {
    return transaction(async (client) => {
      // Check prediction exists and is active
      const prediction = await client.query(
        "SELECT * FROM predictions WHERE id = $1 AND status = 'active'",
        [predictionId]
      );
      if (prediction.rows.length === 0) {
        throw new NotFoundError('Active prediction');
      }

      // Check if already voted
      const existingVote = await client.query(
        'SELECT id FROM votes WHERE user_id = $1 AND prediction_id = $2',
        [userId, predictionId]
      );
      if (existingVote.rows.length > 0) {
        throw new ConflictError('You have already voted on this prediction');
      }

      // Verify option belongs to prediction
      const option = await client.query(
        'SELECT * FROM prediction_options WHERE id = $1 AND prediction_id = $2',
        [optionId, predictionId]
      );
      if (option.rows.length === 0) {
        throw new BadRequestError('Invalid option for this prediction');
      }

      // Calculate XP
      const xpEarned = await gamificationService.calculateVoteXP(userId);

      // Insert vote
      await client.query(
        'INSERT INTO votes (id, user_id, prediction_id, option_id, xp_earned) VALUES ($1, $2, $3, $4, $5)',
        [generateId(), userId, predictionId, optionId, xpEarned]
      );

      // Update option vote count
      await client.query(
        'UPDATE prediction_options SET vote_count = vote_count + 1 WHERE id = $1',
        [optionId]
      );

      // Update prediction participants count
      await client.query(
        'UPDATE predictions SET participants_count = participants_count + 1 WHERE id = $1',
        [predictionId]
      );

      // Recalculate percentages
      const allOptions = await client.query(
        'SELECT * FROM prediction_options WHERE prediction_id = $1',
        [predictionId]
      );

      const totalVotes = allOptions.rows.reduce((sum: number, o: any) => sum + o.vote_count, 0);
      for (const opt of allOptions.rows) {
        const percentage = totalVotes > 0 ? (opt.vote_count / totalVotes) * 100 : 0;
        await client.query(
          'UPDATE prediction_options SET vote_percentage = $1 WHERE id = $2',
          [Math.round(percentage * 10) / 10, opt.id]
        );
      }

      // Award XP
      await gamificationService.awardXP(userId, xpEarned, 'vote', client);

      // Update last prediction date and streak
      await client.query(
        `UPDATE users SET
          last_prediction_date = CURRENT_DATE,
          current_streak = CASE
            WHEN last_prediction_date = CURRENT_DATE - 1 THEN current_streak + 1
            WHEN last_prediction_date = CURRENT_DATE THEN current_streak
            ELSE 1
          END,
          longest_streak = GREATEST(longest_streak, CASE
            WHEN last_prediction_date = CURRENT_DATE - 1 THEN current_streak + 1
            WHEN last_prediction_date = CURRENT_DATE THEN current_streak
            ELSE 1
          END)
         WHERE id = $1`,
        [userId]
      );

      // Check badge unlocks
      const badgesUnlocked = await gamificationService.checkBadgeUnlocks(userId, 'vote', client);

      // Update challenge progress
      await gamificationService.updateChallengeProgress(userId, 'vote', prediction.rows[0].category, client);

      // Get updated options
      const updatedOptions = await client.query(
        'SELECT * FROM prediction_options WHERE prediction_id = $1 ORDER BY display_order',
        [predictionId]
      );

      // Invalidate caches
      await cacheDel(`user:${userId}`);

      return {
        xpEarned,
        voteCounts: updatedOptions.rows,
        badgesUnlocked,
      };
    });
  }

  async getUserVote(userId: string, predictionId: string): Promise<Vote | null> {
    return queryOne<Vote>(
      'SELECT * FROM votes WHERE user_id = $1 AND prediction_id = $2',
      [userId, predictionId]
    );
  }

  async share(userId: string, predictionId: string, platform: string): Promise<void> {
    await query(
      'INSERT INTO shares (id, user_id, prediction_id, platform) VALUES ($1, $2, $3, $4)',
      [generateId(), userId, predictionId, platform]
    );

    await query(
      'UPDATE predictions SET shares_count = shares_count + 1 WHERE id = $1',
      [predictionId]
    );
  }

  async resolve(predictionId: string, winningOptionId: string): Promise<void> {
    await transaction(async (client) => {
      // Update prediction
      await client.query(
        `UPDATE predictions SET status = 'resolved', winning_option_id = $1, resolved_at = NOW() WHERE id = $2`,
        [winningOptionId, predictionId]
      );

      // Mark votes as correct/incorrect
      await client.query(
        'UPDATE votes SET is_correct = (option_id = $1) WHERE prediction_id = $2',
        [winningOptionId, predictionId]
      );

      // Award bonus XP to correct voters
      const correctVoters = await client.query(
        'SELECT user_id FROM votes WHERE prediction_id = $1 AND option_id = $2',
        [predictionId, winningOptionId]
      );

      for (const voter of correctVoters.rows) {
        await gamificationService.awardXP(voter.user_id, 15, 'correct_prediction', client);
        await client.query(
          'UPDATE users SET correct_predictions = correct_predictions + 1 WHERE id = $1',
          [voter.user_id]
        );
        await cacheDel(`user:${voter.user_id}`);
      }
    });
  }

  async updateTrendingScores(): Promise<void> {
    await query(`
      UPDATE predictions SET trending_score = (
        participants_count * 2 +
        comments_count * 3 +
        shares_count * 5 +
        GREATEST(0, 100 - EXTRACT(EPOCH FROM (NOW() - created_at)) / 3600)
      )
      WHERE status = 'active'
    `);
  }

  async search(queryStr: string, page: number = 1, limit: number = 20): Promise<{ predictions: Prediction[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    const predictions = await query<Prediction>(
      `SELECT p.*, u.display_name as creator_name
       FROM predictions p
       JOIN users u ON p.creator_id = u.id
       WHERE p.status = 'active' AND p.question ILIKE $1
       ORDER BY p.trending_score DESC
       LIMIT $2 OFFSET $3`,
      [`%${queryStr}%`, safeLimit + 1, offset]
    );

    const hasMore = predictions.length > safeLimit;
    return { predictions: predictions.slice(0, safeLimit), hasMore };
  }
}

export const predictionService = new PredictionService();
