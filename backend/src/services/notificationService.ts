import { query, queryOne } from '../config/database';
import { generateId, paginate } from '../utils/helpers';
import { NotificationType, User } from '../types';
import { logger } from '../utils/logger';

export class NotificationService {
  async send(
    userId: string,
    type: NotificationType,
    data: Record<string, any>
  ): Promise<void> {
    const title = this.getTitle(type, data);
    const message = this.getMessage(type, data);
    const actionUrl = this.getActionUrl(type, data);

    // Save to database
    await query(
      `INSERT INTO notifications (id, user_id, type, title, message, action_url, data)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [generateId(), userId, type, title, message, actionUrl, JSON.stringify(data)]
    );

    // TODO: Send push notification via Firebase if user has push token
    // TODO: Send via WebSocket if user is online
  }

  async getByUser(
    userId: string,
    page: number = 1,
    limit: number = 20,
    unreadOnly: boolean = false
  ): Promise<{ notifications: any[]; hasMore: boolean; unreadCount: number }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    let whereClause = 'user_id = $1';
    if (unreadOnly) {
      whereClause += ' AND read = false';
    }

    const notifications = await query(
      `SELECT * FROM notifications WHERE ${whereClause}
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, safeLimit + 1, offset]
    );

    const unreadResult = await queryOne<{ count: string }>(
      'SELECT COUNT(*) as count FROM notifications WHERE user_id = $1 AND read = false',
      [userId]
    );

    const hasMore = notifications.length > safeLimit;
    return {
      notifications: notifications.slice(0, safeLimit),
      hasMore,
      unreadCount: parseInt(unreadResult?.count || '0'),
    };
  }

  async markAsRead(notificationId: string, userId: string): Promise<void> {
    await query(
      'UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2',
      [notificationId, userId]
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await query(
      'UPDATE notifications SET read = true WHERE user_id = $1 AND read = false',
      [userId]
    );
  }

  private getTitle(type: NotificationType, data: Record<string, any>): string {
    switch (type) {
      case NotificationType.XP_EARNED:
        return `+${data.amount} XP earned!`;
      case NotificationType.BADGE_UNLOCKED:
        return `Badge Unlocked: ${data.badgeName}`;
      case NotificationType.PREDICTION_RESOLVED:
        return data.isCorrect ? 'Correct Prediction!' : 'Prediction Resolved';
      case NotificationType.COMMENT_REPLY:
        return `${data.userName} replied to your comment`;
      case NotificationType.NEW_FOLLOWER:
        return `${data.userName} started following you`;
      case NotificationType.LEAGUE_RANK_CHANGE:
        return `League rank changed to #${data.newRank}`;
      case NotificationType.CHALLENGE_COMPLETED:
        return 'Challenge Completed!';
      case NotificationType.STREAK_REMINDER:
        return 'Don\'t lose your streak!';
      default:
        return 'Notification';
    }
  }

  private getMessage(type: NotificationType, data: Record<string, any>): string {
    switch (type) {
      case NotificationType.XP_EARNED:
        return `You earned ${data.amount} XP for ${data.reason}. Keep going!`;
      case NotificationType.BADGE_UNLOCKED:
        return `Congratulations! You've unlocked the "${data.badgeName}" badge. ${data.badgeDescription}`;
      case NotificationType.PREDICTION_RESOLVED:
        return data.isCorrect
          ? `Your prediction on "${data.question}" was correct! +${data.xpBonus} XP bonus.`
          : `The prediction "${data.question}" has been resolved.`;
      case NotificationType.COMMENT_REPLY:
        return `"${data.commentPreview}"`;
      case NotificationType.NEW_FOLLOWER:
        return `${data.userName} is now following you. Follow back?`;
      case NotificationType.LEAGUE_RANK_CHANGE:
        return `Your rank in ${data.leagueName} changed from #${data.oldRank} to #${data.newRank}.`;
      case NotificationType.CHALLENGE_COMPLETED:
        return `You completed "${data.challengeDescription}" and earned ${data.xpReward} XP!`;
      case NotificationType.STREAK_REMINDER:
        return `Your ${data.streakDays}-day streak is at risk! Make a prediction today to keep it alive.`;
      default:
        return '';
    }
  }

  private getActionUrl(type: NotificationType, data: Record<string, any>): string | null {
    switch (type) {
      case NotificationType.PREDICTION_RESOLVED:
      case NotificationType.COMMENT_REPLY:
        return data.predictionId ? `/predictions/${data.predictionId}` : null;
      case NotificationType.NEW_FOLLOWER:
        return data.userId ? `/users/${data.userId}` : null;
      case NotificationType.LEAGUE_RANK_CHANGE:
        return data.leagueId ? `/leagues/${data.leagueId}` : null;
      default:
        return null;
    }
  }
}

export const notificationService = new NotificationService();
