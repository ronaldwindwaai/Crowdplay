import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { predictionService } from '../services/predictionService';
import { authenticate, optionalAuth } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const createPredictionSchema = z.object({
  question: z.string().min(10).max(500),
  category: z.string().min(2).max(50),
  options: z.array(z.string().min(1).max(200)).min(2).max(6),
  endsAt: z.string().transform((s) => new Date(s)),
  type: z.enum(['public', 'private']).default('public'),
  disputeMethod: z.enum(['automatic', 'community']).default('community'),
});

const voteSchema = z.object({
  optionId: z.string().uuid(),
});

const shareSchema = z.object({
  platform: z.string().min(1).max(30),
});

// GET /api/predictions/feed
router.get('/feed', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = (req.query.filter as string) || 'trending';
    const category = req.query.category as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const result = await predictionService.getFeed({
      filter: filter as any,
      category,
      userId: req.userId,
      page,
      limit,
    });

    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// GET /api/predictions/search
router.get('/search', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const q = req.query.q as string;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    if (!q || q.length < 2) {
      res.json({ success: true, predictions: [], hasMore: false });
      return;
    }

    const result = await predictionService.search(q, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// GET /api/predictions/:id
router.get('/:id', optionalAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const prediction = await predictionService.getById(req.params.id);
    let userVote = null;
    if (req.userId) {
      userVote = await predictionService.getUserVote(req.userId, req.params.id);
    }
    res.json({ success: true, prediction, userVote });
  } catch (error) {
    next(error);
  }
});

// POST /api/predictions
router.post(
  '/',
  authenticate,
  validate(createPredictionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const prediction = await predictionService.create(req.userId!, {
        question: req.body.question,
        category: req.body.category,
        options: req.body.options,
        endsAt: req.body.endsAt,
        type: req.body.type,
        disputeMethod: req.body.disputeMethod,
      });

      res.status(201).json({ success: true, prediction });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/predictions/:id/vote
router.post(
  '/:id/vote',
  authenticate,
  validate(voteSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await predictionService.vote(
        req.userId!,
        req.params.id,
        req.body.optionId
      );

      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/predictions/:id/share
router.post(
  '/:id/share',
  authenticate,
  validate(shareSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await predictionService.share(req.userId!, req.params.id, req.body.platform);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
