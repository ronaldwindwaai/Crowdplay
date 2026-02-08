import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { userService } from '../services/userService';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';

const router = Router();

const updateUserSchema = z.object({
  displayName: z.string().min(2).max(50).optional(),
  avatarUrl: z.string().url().optional(),
  bio: z.string().max(200).optional(),
  interests: z.array(z.string()).max(10).optional(),
  pushToken: z.string().optional(),
  notificationSettings: z.object({
    push: z.boolean(),
    email: z.boolean(),
    sms: z.boolean(),
    xpEarned: z.boolean(),
    badgeUnlocked: z.boolean(),
    predictionResolved: z.boolean(),
    commentReply: z.boolean(),
    newFollower: z.boolean(),
    streakReminder: z.boolean(),
  }).optional(),
});

// GET /api/users/me
router.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await userService.getProfile(req.userId!);
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
});

// PATCH /api/users/me
router.patch(
  '/me',
  authenticate,
  validate(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data: any = {};
      if (req.body.displayName) data.display_name = req.body.displayName;
      if (req.body.avatarUrl) data.avatar_url = req.body.avatarUrl;
      if (req.body.bio !== undefined) data.bio = req.body.bio;
      if (req.body.interests) data.interests = req.body.interests;
      if (req.body.pushToken) data.push_token = req.body.pushToken;
      if (req.body.notificationSettings) data.notification_settings = req.body.notificationSettings;

      const user = await userService.update(req.userId!, data);
      res.json({ success: true, user });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/users/me/history
router.get('/me/history', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await userService.getHistory(req.userId!, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/:id
router.get('/:id', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await userService.getProfile(req.params.id);
    const isFollowing = await userService.isFollowing(req.userId!, req.params.id);
    res.json({ success: true, user, isFollowing });
  } catch (error) {
    next(error);
  }
});

// POST /api/users/:id/follow
router.post('/:id/follow', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await userService.follow(req.userId!, req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/users/:id/follow
router.delete('/:id/follow', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    await userService.unfollow(req.userId!, req.params.id);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/:id/followers
router.get('/:id/followers', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await userService.getFollowers(req.params.id, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

// GET /api/users/:id/following
router.get('/:id/following', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const result = await userService.getFollowing(req.params.id, page, limit);
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
});

export default router;
