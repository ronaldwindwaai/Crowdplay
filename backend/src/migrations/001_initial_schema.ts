import { Pool } from 'pg';

export async function up(pool: Pool): Promise<void> {
  await pool.query(`
    -- Enable UUID extension
    CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

    -- ============================================
    -- USERS
    -- ============================================
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      phone_number VARCHAR(20) UNIQUE NOT NULL,
      display_name VARCHAR(50) NOT NULL,
      avatar_url TEXT,
      bio VARCHAR(200),
      interests TEXT[] DEFAULT '{}',
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 0,
      current_streak INTEGER DEFAULT 0,
      longest_streak INTEGER DEFAULT 0,
      last_prediction_date DATE,
      reputation INTEGER DEFAULT 0,
      followers_count INTEGER DEFAULT 0,
      following_count INTEGER DEFAULT 0,
      predictions_count INTEGER DEFAULT 0,
      correct_predictions INTEGER DEFAULT 0,
      push_token TEXT,
      notification_settings JSONB DEFAULT '{"push": true, "email": true, "sms": false, "xpEarned": true, "badgeUnlocked": true, "predictionResolved": true, "commentReply": true, "newFollower": true, "streakReminder": true}',
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_users_phone ON users(phone_number);
    CREATE INDEX idx_users_xp ON users(xp DESC);
    CREATE INDEX idx_users_level ON users(level DESC);
    CREATE INDEX idx_users_active ON users(is_active) WHERE is_active = true;

    -- ============================================
    -- PREDICTIONS
    -- ============================================
    CREATE TABLE IF NOT EXISTS predictions (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      creator_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      question TEXT NOT NULL,
      category VARCHAR(50) NOT NULL,
      type VARCHAR(10) DEFAULT 'public' CHECK (type IN ('public', 'private')),
      status VARCHAR(15) DEFAULT 'active' CHECK (status IN ('active', 'resolved', 'disputed', 'cancelled')),
      dispute_method VARCHAR(15) DEFAULT 'community' CHECK (dispute_method IN ('automatic', 'community')),
      ends_at TIMESTAMPTZ NOT NULL,
      resolved_at TIMESTAMPTZ,
      winning_option_id UUID,
      participants_count INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      shares_count INTEGER DEFAULT 0,
      trending_score FLOAT DEFAULT 0,
      ai_generated BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_predictions_creator ON predictions(creator_id);
    CREATE INDEX idx_predictions_category ON predictions(category);
    CREATE INDEX idx_predictions_status ON predictions(status);
    CREATE INDEX idx_predictions_trending ON predictions(trending_score DESC) WHERE status = 'active';
    CREATE INDEX idx_predictions_ends_at ON predictions(ends_at) WHERE status = 'active';
    CREATE INDEX idx_predictions_created ON predictions(created_at DESC);

    -- ============================================
    -- PREDICTION OPTIONS
    -- ============================================
    CREATE TABLE IF NOT EXISTS prediction_options (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
      text VARCHAR(200) NOT NULL,
      vote_count INTEGER DEFAULT 0,
      vote_percentage FLOAT DEFAULT 0,
      display_order INTEGER DEFAULT 0
    );

    CREATE INDEX idx_options_prediction ON prediction_options(prediction_id);

    -- ============================================
    -- VOTES
    -- ============================================
    CREATE TABLE IF NOT EXISTS votes (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
      option_id UUID NOT NULL REFERENCES prediction_options(id) ON DELETE CASCADE,
      is_correct BOOLEAN,
      xp_earned INTEGER DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, prediction_id)
    );

    CREATE INDEX idx_votes_user ON votes(user_id);
    CREATE INDEX idx_votes_prediction ON votes(prediction_id);
    CREATE INDEX idx_votes_user_prediction ON votes(user_id, prediction_id);

    -- ============================================
    -- COMMENTS
    -- ============================================
    CREATE TABLE IF NOT EXISTS comments (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      parent_id UUID REFERENCES comments(id) ON DELETE CASCADE,
      content VARCHAR(500) NOT NULL,
      likes_count INTEGER DEFAULT 0,
      is_edited BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_comments_prediction ON comments(prediction_id);
    CREATE INDEX idx_comments_user ON comments(user_id);
    CREATE INDEX idx_comments_parent ON comments(parent_id) WHERE parent_id IS NOT NULL;

    -- ============================================
    -- COMMENT LIKES
    -- ============================================
    CREATE TABLE IF NOT EXISTS comment_likes (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      comment_id UUID NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(comment_id, user_id)
    );

    CREATE INDEX idx_comment_likes_comment ON comment_likes(comment_id);

    -- ============================================
    -- FOLLOWS
    -- ============================================
    CREATE TABLE IF NOT EXISTS follows (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(follower_id, following_id),
      CHECK(follower_id != following_id)
    );

    CREATE INDEX idx_follows_follower ON follows(follower_id);
    CREATE INDEX idx_follows_following ON follows(following_id);

    -- ============================================
    -- LEAGUES
    -- ============================================
    CREATE TABLE IF NOT EXISTS leagues (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(100) NOT NULL,
      description TEXT,
      tier VARCHAR(15) DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
      icon_url TEXT,
      xp_multiplier FLOAT DEFAULT 1.0,
      max_members INTEGER DEFAULT 100,
      members_count INTEGER DEFAULT 0,
      season_number INTEGER DEFAULT 1,
      season_start TIMESTAMPTZ NOT NULL,
      season_end TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_leagues_tier ON leagues(tier);

    -- ============================================
    -- LEAGUE MEMBERS
    -- ============================================
    CREATE TABLE IF NOT EXISTS league_members (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      league_id UUID NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      xp_in_league INTEGER DEFAULT 0,
      rank INTEGER DEFAULT 0,
      joined_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(league_id, user_id)
    );

    CREATE INDEX idx_league_members_league ON league_members(league_id);
    CREATE INDEX idx_league_members_user ON league_members(user_id);
    CREATE INDEX idx_league_members_rank ON league_members(league_id, xp_in_league DESC);

    -- ============================================
    -- BADGES
    -- ============================================
    CREATE TABLE IF NOT EXISTS badges (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name VARCHAR(50) NOT NULL,
      description VARCHAR(200) NOT NULL,
      icon VARCHAR(50) NOT NULL,
      category VARCHAR(30) NOT NULL,
      requirement_type VARCHAR(50) NOT NULL,
      requirement_value INTEGER NOT NULL
    );

    -- ============================================
    -- USER BADGES
    -- ============================================
    CREATE TABLE IF NOT EXISTS user_badges (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      badge_id UUID NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
      unlocked_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(user_id, badge_id)
    );

    CREATE INDEX idx_user_badges_user ON user_badges(user_id);

    -- ============================================
    -- DAILY CHALLENGES
    -- ============================================
    CREATE TABLE IF NOT EXISTS daily_challenges (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(30) NOT NULL,
      description VARCHAR(200) NOT NULL,
      category VARCHAR(50),
      target INTEGER NOT NULL,
      progress INTEGER DEFAULT 0,
      xp_reward INTEGER NOT NULL,
      completed BOOLEAN DEFAULT false,
      date DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_challenges_user_date ON daily_challenges(user_id, date);

    -- ============================================
    -- NOTIFICATIONS
    -- ============================================
    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      type VARCHAR(30) NOT NULL,
      title VARCHAR(200) NOT NULL,
      message TEXT NOT NULL,
      action_url TEXT,
      data JSONB,
      read BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
    CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read = false;

    -- ============================================
    -- SHARES
    -- ============================================
    CREATE TABLE IF NOT EXISTS shares (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
      platform VARCHAR(30) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE INDEX idx_shares_prediction ON shares(prediction_id);

    -- ============================================
    -- MIGRATIONS TRACKING
    -- ============================================
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMPTZ DEFAULT NOW()
    );

    -- ============================================
    -- UPDATED_AT TRIGGER
    -- ============================================
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ language 'plpgsql';

    CREATE TRIGGER update_users_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

    CREATE TRIGGER update_predictions_updated_at
      BEFORE UPDATE ON predictions
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

    CREATE TRIGGER update_comments_updated_at
      BEFORE UPDATE ON comments
      FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(pool: Pool): Promise<void> {
  await pool.query(`
    DROP TABLE IF EXISTS shares CASCADE;
    DROP TABLE IF EXISTS notifications CASCADE;
    DROP TABLE IF EXISTS daily_challenges CASCADE;
    DROP TABLE IF EXISTS user_badges CASCADE;
    DROP TABLE IF EXISTS badges CASCADE;
    DROP TABLE IF EXISTS league_members CASCADE;
    DROP TABLE IF EXISTS leagues CASCADE;
    DROP TABLE IF EXISTS follows CASCADE;
    DROP TABLE IF EXISTS comment_likes CASCADE;
    DROP TABLE IF EXISTS comments CASCADE;
    DROP TABLE IF EXISTS votes CASCADE;
    DROP TABLE IF EXISTS prediction_options CASCADE;
    DROP TABLE IF EXISTS predictions CASCADE;
    DROP TABLE IF EXISTS users CASCADE;
    DROP TABLE IF EXISTS migrations CASCADE;
    DROP FUNCTION IF EXISTS update_updated_at_column CASCADE;
  `);
}
