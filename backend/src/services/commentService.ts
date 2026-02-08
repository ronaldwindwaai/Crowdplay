import { query, queryOne, transaction } from '../config/database';
import { generateId, paginate, sanitizeHtml } from '../utils/helpers';
import { NotFoundError, BadRequestError } from '../utils/errors';
import { Comment } from '../types';
import { gamificationService } from './gamificationService';

export class CommentService {
  async getByPrediction(
    predictionId: string,
    sort: 'top' | 'newest' | 'oldest' = 'top',
    page: number = 1,
    limit: number = 20
  ): Promise<{ comments: any[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    let orderBy: string;
    switch (sort) {
      case 'top':
        orderBy = 'c.likes_count DESC, c.created_at DESC';
        break;
      case 'newest':
        orderBy = 'c.created_at DESC';
        break;
      case 'oldest':
        orderBy = 'c.created_at ASC';
        break;
    }

    // Get top-level comments
    const comments = await query(
      `SELECT c.*, u.display_name, u.avatar_url, u.level
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.prediction_id = $1 AND c.parent_id IS NULL
       ORDER BY ${orderBy}
       LIMIT $2 OFFSET $3`,
      [predictionId, safeLimit + 1, offset]
    );

    // For each top-level comment, get replies (limited to 2 levels)
    const commentsWithReplies = await Promise.all(
      comments.slice(0, safeLimit).map(async (comment: any) => {
        const replies = await query(
          `SELECT c.*, u.display_name, u.avatar_url, u.level
           FROM comments c
           JOIN users u ON c.user_id = u.id
           WHERE c.parent_id = $1
           ORDER BY c.created_at ASC
           LIMIT 10`,
          [comment.id]
        );
        return { ...comment, replies };
      })
    );

    const hasMore = comments.length > safeLimit;
    return { comments: commentsWithReplies, hasMore };
  }

  async create(
    predictionId: string,
    userId: string,
    content: string,
    parentId?: string
  ): Promise<Comment & { display_name: string; avatar_url: string }> {
    if (content.length > 500) {
      throw new BadRequestError('Comment must be 500 characters or less');
    }

    // Sanitize content
    const sanitizedContent = sanitizeHtml(content.trim());

    // Verify prediction exists
    const prediction = await queryOne(
      'SELECT id FROM predictions WHERE id = $1',
      [predictionId]
    );
    if (!prediction) throw new NotFoundError('Prediction');

    // If reply, verify parent comment exists and belongs to same prediction
    if (parentId) {
      const parent = await queryOne<Comment>(
        'SELECT * FROM comments WHERE id = $1 AND prediction_id = $2',
        [parentId, predictionId]
      );
      if (!parent) throw new NotFoundError('Parent comment');

      // Only allow 2 levels of threading
      if (parent.parent_id) {
        throw new BadRequestError('Cannot reply to a reply (max 2 levels)');
      }
    }

    return transaction(async (client) => {
      const commentId = generateId();

      const result = await client.query(
        `INSERT INTO comments (id, prediction_id, user_id, parent_id, content)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [commentId, predictionId, userId, parentId || null, sanitizedContent]
      );

      // Update prediction comment count
      await client.query(
        'UPDATE predictions SET comments_count = comments_count + 1 WHERE id = $1',
        [predictionId]
      );

      // Get user info
      const user = await client.query(
        'SELECT display_name, avatar_url, level FROM users WHERE id = $1',
        [userId]
      );

      // Award XP for commenting
      await gamificationService.awardXP(userId, 3, 'comment', client);

      // Update challenge progress
      await gamificationService.updateChallengeProgress(userId, 'comment', undefined, client);

      return {
        ...result.rows[0],
        display_name: user.rows[0].display_name,
        avatar_url: user.rows[0].avatar_url,
        level: user.rows[0].level,
      };
    });
  }

  async toggleLike(commentId: string, userId: string): Promise<{ liked: boolean; likeCount: number }> {
    return transaction(async (client) => {
      const existing = await client.query(
        'SELECT id FROM comment_likes WHERE comment_id = $1 AND user_id = $2',
        [commentId, userId]
      );

      let liked: boolean;
      if (existing.rows.length > 0) {
        // Unlike
        await client.query(
          'DELETE FROM comment_likes WHERE comment_id = $1 AND user_id = $2',
          [commentId, userId]
        );
        await client.query(
          'UPDATE comments SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = $1',
          [commentId]
        );
        liked = false;
      } else {
        // Like
        await client.query(
          'INSERT INTO comment_likes (id, comment_id, user_id) VALUES ($1, $2, $3)',
          [generateId(), commentId, userId]
        );
        await client.query(
          'UPDATE comments SET likes_count = likes_count + 1 WHERE id = $1',
          [commentId]
        );
        liked = true;
      }

      const comment = await client.query(
        'SELECT likes_count FROM comments WHERE id = $1',
        [commentId]
      );

      return { liked, likeCount: comment.rows[0]?.likes_count || 0 };
    });
  }

  async delete(commentId: string, userId: string): Promise<void> {
    const comment = await queryOne<Comment>(
      'SELECT * FROM comments WHERE id = $1',
      [commentId]
    );

    if (!comment) throw new NotFoundError('Comment');
    if (comment.user_id !== userId) throw new BadRequestError('Cannot delete another user\'s comment');

    await transaction(async (client) => {
      // Delete comment and its replies
      await client.query('DELETE FROM comments WHERE id = $1 OR parent_id = $1', [commentId]);
      await client.query(
        'UPDATE predictions SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = $1',
        [comment.prediction_id]
      );
    });
  }
}

export const commentService = new CommentService();
