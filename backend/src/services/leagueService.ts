import { query, queryOne, transaction } from '../config/database';
import { cacheGet, cacheSet } from '../config/redis';
import { generateId, paginate } from '../utils/helpers';
import { NotFoundError, BadRequestError, ConflictError } from '../utils/errors';
import { League, LeagueMember } from '../types';

export class LeagueService {
  async getAll(page: number = 1, limit: number = 20, tier?: string): Promise<{ leagues: League[]; hasMore: boolean }> {
    const { offset, limit: safeLimit } = paginate(page, limit);

    let whereClause = '';
    const params: any[] = [];
    let paramIndex = 1;

    if (tier) {
      whereClause = `WHERE tier = $${paramIndex++}`;
      params.push(tier);
    }

    params.push(safeLimit + 1, offset);

    const leagues = await query<League>(
      `SELECT * FROM leagues ${whereClause}
       ORDER BY tier DESC, members_count DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );

    const hasMore = leagues.length > safeLimit;
    return { leagues: leagues.slice(0, safeLimit), hasMore };
  }

  async getById(leagueId: string): Promise<League> {
    const league = await queryOne<League>(
      'SELECT * FROM leagues WHERE id = $1',
      [leagueId]
    );
    if (!league) throw new NotFoundError('League');
    return league;
  }

  async join(leagueId: string, userId: string): Promise<void> {
    await transaction(async (client) => {
      const league = await client.query('SELECT * FROM leagues WHERE id = $1', [leagueId]);
      if (league.rows.length === 0) throw new NotFoundError('League');

      if (league.rows[0].members_count >= league.rows[0].max_members) {
        throw new BadRequestError('League is full');
      }

      const existing = await client.query(
        'SELECT id FROM league_members WHERE league_id = $1 AND user_id = $2',
        [leagueId, userId]
      );
      if (existing.rows.length > 0) {
        throw new ConflictError('Already a member of this league');
      }

      await client.query(
        'INSERT INTO league_members (id, league_id, user_id) VALUES ($1, $2, $3)',
        [generateId(), leagueId, userId]
      );

      await client.query(
        'UPDATE leagues SET members_count = members_count + 1 WHERE id = $1',
        [leagueId]
      );
    });
  }

  async leave(leagueId: string, userId: string): Promise<void> {
    await transaction(async (client) => {
      const result = await client.query(
        'DELETE FROM league_members WHERE league_id = $1 AND user_id = $2 RETURNING id',
        [leagueId, userId]
      );

      if (result.rows.length === 0) {
        throw new NotFoundError('League membership');
      }

      await client.query(
        'UPDATE leagues SET members_count = GREATEST(members_count - 1, 0) WHERE id = $1',
        [leagueId]
      );
    });
  }

  async getLeaderboard(leagueId: string, page: number = 1, limit: number = 50): Promise<{ rankings: any[]; hasMore: boolean }> {
    const cacheKey = `leaderboard:league:${leagueId}:${page}`;
    const cached = await cacheGet<any[]>(cacheKey);
    if (cached) return { rankings: cached, hasMore: cached.length === limit };

    const { offset, limit: safeLimit } = paginate(page, limit);

    const rankings = await query(
      `SELECT lm.*, u.display_name, u.avatar_url, u.level,
        RANK() OVER (ORDER BY lm.xp_in_league DESC) as rank
       FROM league_members lm
       JOIN users u ON lm.user_id = u.id
       WHERE lm.league_id = $1
       ORDER BY lm.xp_in_league DESC
       LIMIT $2 OFFSET $3`,
      [leagueId, safeLimit + 1, offset]
    );

    const hasMore = rankings.length > safeLimit;
    const result = rankings.slice(0, safeLimit);

    await cacheSet(cacheKey, result, 900); // 15 min cache
    return { rankings: result, hasMore };
  }

  async getUserLeagues(userId: string): Promise<any[]> {
    return query(
      `SELECT l.*, lm.xp_in_league, lm.rank, lm.joined_at
       FROM league_members lm
       JOIN leagues l ON lm.league_id = l.id
       WHERE lm.user_id = $1
       ORDER BY l.tier DESC`,
      [userId]
    );
  }

  // Update rankings (called by cron)
  async updateRankings(leagueId: string): Promise<void> {
    await query(`
      WITH ranked AS (
        SELECT id, RANK() OVER (ORDER BY xp_in_league DESC) as new_rank
        FROM league_members
        WHERE league_id = $1
      )
      UPDATE league_members lm SET rank = r.new_rank
      FROM ranked r
      WHERE lm.id = r.id
    `, [leagueId]);
  }
}

export const leagueService = new LeagueService();
