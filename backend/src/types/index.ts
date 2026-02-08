export interface User {
  id: string;
  phone_number: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  interests: string[];
  xp: number;
  level: number;
  current_streak: number;
  longest_streak: number;
  last_prediction_date: Date | null;
  reputation: number;
  followers_count: number;
  following_count: number;
  predictions_count: number;
  correct_predictions: number;
  push_token: string | null;
  notification_settings: NotificationSettings;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface NotificationSettings {
  push: boolean;
  email: boolean;
  sms: boolean;
  xpEarned: boolean;
  badgeUnlocked: boolean;
  predictionResolved: boolean;
  commentReply: boolean;
  newFollower: boolean;
  streakReminder: boolean;
}

export interface Prediction {
  id: string;
  creator_id: string;
  question: string;
  category: string;
  type: 'public' | 'private';
  status: 'active' | 'resolved' | 'disputed' | 'cancelled';
  dispute_method: 'automatic' | 'community';
  ends_at: Date;
  resolved_at: Date | null;
  winning_option_id: string | null;
  participants_count: number;
  comments_count: number;
  shares_count: number;
  trending_score: number;
  ai_generated: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PredictionOption {
  id: string;
  prediction_id: string;
  text: string;
  vote_count: number;
  vote_percentage: number;
  display_order: number;
}

export interface Vote {
  id: string;
  user_id: string;
  prediction_id: string;
  option_id: string;
  is_correct: boolean | null;
  xp_earned: number;
  created_at: Date;
}

export interface Comment {
  id: string;
  prediction_id: string;
  user_id: string;
  parent_id: string | null;
  content: string;
  likes_count: number;
  is_edited: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface League {
  id: string;
  name: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  icon_url: string | null;
  xp_multiplier: number;
  max_members: number;
  members_count: number;
  season_number: number;
  season_start: Date;
  season_end: Date;
  created_at: Date;
}

export interface LeagueMember {
  id: string;
  league_id: string;
  user_id: string;
  xp_in_league: number;
  rank: number;
  joined_at: Date;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  requirement_type: string;
  requirement_value: number;
}

export interface UserBadge {
  id: string;
  user_id: string;
  badge_id: string;
  unlocked_at: Date;
}

export interface DailyChallenge {
  id: string;
  user_id: string;
  type: string;
  description: string;
  target: number;
  progress: number;
  xp_reward: number;
  completed: boolean;
  date: string;
  created_at: Date;
}

export interface Notification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  action_url: string | null;
  data: Record<string, any> | null;
  read: boolean;
  created_at: Date;
}

export enum NotificationType {
  XP_EARNED = 'xp_earned',
  BADGE_UNLOCKED = 'badge_unlocked',
  PREDICTION_RESOLVED = 'prediction_resolved',
  COMMENT_REPLY = 'comment_reply',
  NEW_FOLLOWER = 'new_follower',
  LEAGUE_RANK_CHANGE = 'league_rank_change',
  CHALLENGE_COMPLETED = 'challenge_completed',
  STREAK_REMINDER = 'streak_reminder',
}

export interface Follow {
  id: string;
  follower_id: string;
  following_id: string;
  created_at: Date;
}

// API types
export interface PaginatedResponse<T> {
  data: T[];
  hasMore: boolean;
  total: number;
  page: number;
  limit: number;
}

export interface AuthPayload {
  userId: string;
  phone: string;
  iat: number;
  exp: number;
}

// Extend Express Request
declare global {
  namespace Express {
    interface Request {
      userId?: string;
      user?: User;
    }
  }
}
