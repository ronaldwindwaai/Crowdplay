import { Router, Request, Response, NextFunction } from 'express';
import { leagueService } from '../services/leagueService';
import { authenticate } from '../middleware/auth';

const router = Router();

// GET /api/leagues
router.get('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const tier = req.query.tier as string;

    const result = await leagueService.getAll(page, limit, tier);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// GET /api/leagues/my
router.get('/my', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const leagues = await leagueService.getUserLeagues(req.userId!);
    res.json({ success: true, leagues });
  } catch (error) {
    next(error);
  }
});

// GET /api/leagues/:id
router.get('/:id', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const league = await leagueService.getById(req.params.id);
    res.json({ success: true, league });
  } catch (error) {
    next(error);
  }
});

// POST /api/leagues/:id/join
router.post('/:id/join', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await leagueService.join(req.params.id, req.userId!);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/leagues/:id/leave
router.delete('/:id/leave', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await leagueService.leave(req.params.id, req.userId!);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// GET /api/leagues/:id/leaderboard
router.get('/:id/leaderboard', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const result = await leagueService.getLeaderboard(req.params.id, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
