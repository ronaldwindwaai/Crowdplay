import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { commentService } from '../services/commentService';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const createCommentSchema = z.object({
  content: z.string().min(1).max(500),
  parentId: z.string().uuid().optional(),
});

// GET /api/predictions/:predictionId/comments
router.get(
  '/predictions/:predictionId/comments',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sort = (req.query.sort as string) || 'top';
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;

      const result = await commentService.getByPrediction(
        req.params.predictionId,
        sort as any,
        page,
        limit
      );

      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/predictions/:predictionId/comments
router.post(
  '/predictions/:predictionId/comments',
  authenticate,
  validate(createCommentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const comment = await commentService.create(
        req.params.predictionId,
        req.userId!,
        req.body.content,
        req.body.parentId
      );

      res.status(201).json({ success: true, comment });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/comments/:id/like
router.post(
  '/comments/:id/like',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await commentService.toggleLike(req.params.id, req.userId!);
      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

// DELETE /api/comments/:id
router.delete(
  '/comments/:id',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await commentService.delete(req.params.id, req.userId!);
      res.json({ success: true });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
