import { Router, Request, Response, NextFunction } from 'express';
import { gamificationService } from '../services/gamificationService';
import { authenticate } from '../middleware/auth';

const router = Router();

// GET /api/challenges/daily
router.get('/daily', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const challenges = await gamificationService.generateDailyChallenges(req.userId!);
    res.json({ success: true, challenges });
  } catch (error) {
    next(error);
  }
});

// GET /api/leaderboard
router.get('/leaderboard', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const users = await gamificationService.getLeaderboard(page, limit);
    res.json({ success: true, users });
  } catch (error) {
    next(error);
  }
});

export default router;
