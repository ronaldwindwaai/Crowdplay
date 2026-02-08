import { query, queryOne, transaction } from '../config/database';
import { cacheSet, cacheGet, cacheDel } from '../config/redis';
import { NotFoundError, ConflictError } from '../utils/errors';
import { User } from '../types';
import { paginate } from '../utils/helpers';

export class UserService {
  async getById(userId: string): Promise<User> {
    // Check cache
    const cached = await cacheGet<User>(`user:${userId}`);
    if (cached) return cached;

    const user = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1 AND is_active = true',
      [userId]
    );

    if (!user) throw new NotFoundError('User');

    await cacheSet(`user:${userId}`, user, 300);
    return user;
  }

  async getProfile(userId: string): Promise<User & { badges: any[]; accuracy: number }> {
    const user = await this.getById(userId);

    const badges = await query(
      `SELECT b.* FROM user_badges ub
       JOIN badges b ON ub.badge_id = b.id
       WHERE ub.user_id = $1
       ORDER BY ub.unlocked_at DESC`,
      [userId]
    );

    // Calculate accuracy
    const accuracyResult = await queryOne<{ accuracy: number }>(
      `SELECT
        CASE WHEN COUNT(*) = 0 THEN 0
        ELSE ROUND(COUNT(CASE WHEN is_correct = true THEN 1 END)::numeric / COUNT(*)::numeric * 100, 1)
        END as accuracy
       FROM votes
       WHERE user_id = $1 AND is_correct IS NOT NULL`,
      [userId]
    );

    return {
      ...user,
      badges,
      accuracy: accuracyResult?.accuracy || 0,
    };
  }

  async update(userId: string, data: Partial<Pick<User, 'display_name' | 'avatar_url' | 'bio' | 'interests' | 'push_token' | 'notification_settings'>>): Promise<User> {
    const setClauses: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.display_name !== undefined) {
      setClauses.push(`display_name = $${paramIndex++}`);
      values.push(data.display_name);
    }
    if (data.avatar_url !== undefined) {
      setClauses.push(`avatar_url = $${paramIndex++}`);
      values.push(data.avatar_url);
    }
    if (data.bio !== undefined) {
      setClauses.push(`bio = $${paramIndex++}`);
      values.push(data.bio);
    }
    if (data.interests !== undefined) {
      setClauses.push(`interests = $${paramIndex++}`);
      values.push(data.interests);
    }
    if (data.push_token !== undefined) {
      setClauses.push(`push_token = $${paramIndex++}`);
      values.push(data.push_token);
    }
    if (data.notification_settings !== undefined) {
      setClauses.push(`notification_settings = $${paramIndex++}`);
      values.push(JSON.stringify(data.notification_settings));
    }

    if (setClauses.length === 0) {
      return this.getById(userId);
    }

    values.push(userId);
    const rows = await query<User>(
      `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    if (rows.length === 0) throw new NotFoundError('User');

    await cacheDel(`user:${userId}`);
    return rows[0];
  }

  async follow(followerId: string, followingId: string): Promise<void> {
    if (followerId === followingId) {
      throw new ConflictError('Cannot follow yourself');
    }

    await transaction(async (client) => {
      // Check if already following
      const existing = await client.query(
        'SELECT id FROM follows WHERE follower_id = $1 AND following_id = $2',
        [followerId, followingId]
      );
      if (existing.rows.length > 0) {
        throw new ConflictError('Already following this user');
      }

      await client.query(
        'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2)',
        [followerId, followingId]
      );
      await client.query(
        'UPDATE users SET following_count = following_count + 1 WHERE id = $1',
        [followerId]
      );
      await client.query(
        'UPDATE users SET followers_count = followers_count + 1 WHERE id = $1',
        [followingId]
      );
    });

    await cacheDel(`user:${followerId}`);
    await cacheDel(`user:${followingId}`);
  }

  async unfollow(followerId: string, followingId: string): Promise<void> {
    await transaction(async (client) => {
      const result = await client.query(
        'DELETE FROM follows WHERE follower_id = $1 AND following_id = $2 RETURNING id',
        [followerId, followingId]
      );
      if (result.rows.length === 0) {
        throw new NotFoundError('Follow relationship');
      }

      await client.query(
        'UPDATE users SET following_count = GREATEST(following_count - 1, 0) WHERE id = $1',
        [followerId]
      );
      await client.query(
        'UPDATE users SET followers_count = GREATEST(followers_count - 1, 0) WHERE id = $1',
        [followingId]
      );
    });

    await cacheDel(`user:${followerId}`);
    await cacheDel(`user:${followingId}`);
  }

  async getFollowers(userId: string, page: number = 1, limit: number = 20): Promise<{ users: User[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    const users = await query<User>(
      `SELECT u.* FROM follows f
       JOIN users u ON f.follower_id = u.id
       WHERE f.following_id = $1
       ORDER BY f.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, safeLimit + 1, offset]
    );

    const hasMore = users.length > safeLimit;
    return { users: users.slice(0, safeLimit), hasMore };
  }

  async getFollowing(userId: string, page: number = 1, limit: number = 20): Promise<{ users: User[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    const users = await query<User>(
      `SELECT u.* FROM follows f
       JOIN users u ON f.following_id = u.id
       WHERE f.follower_id = $1
       ORDER BY f.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, safeLimit + 1, offset]
    );

    const hasMore = users.length > safeLimit;
    return { users: users.slice(0, safeLimit), hasMore };
  }

  async isFollowing(followerId: string, followingId: string): Promise<boolean> {
    const result = await queryOne(
      'SELECT id FROM follows WHERE follower_id = $1 AND following_id = $2',
      [followerId, followingId]
    );
    return !!result;
  }

  async getHistory(userId: string, page: number = 1, limit: number = 20): Promise<{
    predictions: any[];
    accuracy: { overall: number; byCategory: Record<string, number> };
    hasMore: boolean;
  }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    const predictions = await query(
      `SELECT
        p.id, p.question, p.category, p.status, p.resolved_at,
        v.option_id, v.is_correct, v.xp_earned, v.created_at as voted_at,
        po.text as user_choice
       FROM votes v
       JOIN predictions p ON v.prediction_id = p.id
       JOIN prediction_options po ON v.option_id = po.id
       WHERE v.user_id = $1
       ORDER BY v.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, safeLimit + 1, offset]
    );

    // Overall accuracy
    const overallAcc = await queryOne<{ accuracy: number }>(
      `SELECT CASE WHEN COUNT(*) = 0 THEN 0
        ELSE ROUND(COUNT(CASE WHEN is_correct THEN 1 END)::numeric / COUNT(*)::numeric * 100, 1)
        END as accuracy
       FROM votes WHERE user_id = $1 AND is_correct IS NOT NULL`,
      [userId]
    );

    // Accuracy by category
    const categoryAcc = await query<{ category: string; accuracy: number }>(
      `SELECT p.category,
        CASE WHEN COUNT(*) = 0 THEN 0
        ELSE ROUND(COUNT(CASE WHEN v.is_correct THEN 1 END)::numeric / COUNT(*)::numeric * 100, 1)
        END as accuracy
       FROM votes v
       JOIN predictions p ON v.prediction_id = p.id
       WHERE v.user_id = $1 AND v.is_correct IS NOT NULL
       GROUP BY p.category`,
      [userId]
    );

    const byCategory: Record<string, number> = {};
    categoryAcc.forEach(c => { byCategory[c.category] = c.accuracy; });

    const hasMore = predictions.length > safeLimit;
    return {
      predictions: predictions.slice(0, safeLimit),
      accuracy: { overall: overallAcc?.accuracy || 0, byCategory },
      hasMore,
    };
  }
}

export const userService = new UserService();
