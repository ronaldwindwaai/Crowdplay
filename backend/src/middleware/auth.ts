import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { UnauthorizedError } from '../utils/errors';
import { queryOne } from '../config/database';
import { cacheGet, cacheSet } from '../config/redis';
import { AuthPayload, User } from '../types';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.split(' ')[1];
    const payload = jwt.verify(token, env.jwt.secret) as AuthPayload;

    // Check cache first
    const cachedUser = await cacheGet<User>(`user:${payload.userId}`);
    if (cachedUser) {
      req.userId = payload.userId;
      req.user = cachedUser;
      return next();
    }

    // Fetch from database
    const user = await queryOne<User>(
      'SELECT * FROM users WHERE id = $1 AND is_active = true',
      [payload.userId]
    );

    if (!user) {
      throw new UnauthorizedError('User not found or inactive');
    }

    // Cache user for 5 minutes
    await cacheSet(`user:${payload.userId}`, user, 300);

    req.userId = payload.userId;
    req.user = user;
    next();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      next(error);
    } else if (error instanceof jwt.JsonWebTokenError) {
      next(new UnauthorizedError('Invalid token'));
    } else if (error instanceof jwt.TokenExpiredError) {
      next(new UnauthorizedError('Token expired'));
    } else {
      next(error);
    }
  }
}

export function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  authenticate(req, _res, next);
}
