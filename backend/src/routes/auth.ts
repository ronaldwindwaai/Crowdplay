import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authService } from '../services/authService';
import { validate } from '../middleware/validate';
import { authenticate } from '../middleware/auth';
import { otpRateLimiter, authRateLimiter } from '../middleware/rateLimiter';

const router = Router();

const sendOtpSchema = z.object({
  phoneNumber: z.string().min(7).max(15),
  countryCode: z.string().default('+264'),
});

const verifyOtpSchema = z.object({
  phoneNumber: z.string().min(7).max(15),
  otp: z.string().length(6),
  countryCode: z.string().default('+264'),
});

// POST /api/auth/send-otp
router.post(
  '/send-otp',
  otpRateLimiter,
  validate(sendOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authService.sendOTP(req.body.phoneNumber, req.body.countryCode);
      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/verify-otp
router.post(
  '/verify-otp',
  authRateLimiter,
  validate(verifyOtpSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authService.verifyOTP(
        req.body.phoneNumber,
        req.body.otp,
        req.body.countryCode
      );
      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

// POST /api/auth/refresh
router.post(
  '/refresh',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await authService.refreshToken(req.userId!);
      res.json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
