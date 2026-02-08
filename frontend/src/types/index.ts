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
  reputation: number;
  followers_count: number;
  following_count: number;
  predictions_count: number;
  correct_predictions: number;
  badges?: Badge[];
  accuracy?: number;
  created_at: string;
}

export interface Prediction {
  id: string;
  creator_id: string;
  creator_name?: string;
  creator_avatar?: string;
  creator_level?: number;
  question: string;
  category: string;
  type: 'public' | 'private';
  status: 'active' | 'resolved' | 'disputed' | 'cancelled';
  dispute_method: 'automatic' | 'community';
  ends_at: string;
  resolved_at: string | null;
  winning_option_id: string | null;
  participants_count: number;
  comments_count: number;
  shares_count: number;
  trending_score: number;
  ai_generated: boolean;
  options: PredictionOption[];
  created_at: string;
}

export interface PredictionOption {
  id: string;
  text: string;
  vote_count: number;
  vote_percentage: number;
  display_order: number;
}

export interface Vote {
  id: string;
  option_id: string;
  is_correct: boolean | null;
  xp_earned: number;
  created_at: string;
}

export interface Comment {
  id: string;
  prediction_id: string;
  user_id: string;
  display_name: string;
  avatar_url: string | null;
  level: number;
  parent_id: string | null;
  content: string;
  likes_count: number;
  is_edited: boolean;
  replies?: Comment[];
  created_at: string;
}

export interface League {
  id: string;
  name: string;
  description: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond';
  xp_multiplier: number;
  max_members: number;
  members_count: number;
  season_number: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
}

export interface DailyChallenge {
  id: string;
  type: string;
  description: string;
  target: number;
  progress: number;
  xp_reward: number;
  completed: boolean;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  action_url: string | null;
  read: boolean;
  created_at: string;
}
