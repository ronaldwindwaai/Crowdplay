import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { redis } from '../config/redis';
import { logger } from '../utils/logger';
import { AuthPayload } from '../types';

let io: Server;

export function initWebSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const payload = jwt.verify(token, env.jwt.secret) as AuthPayload;
      (socket as any).userId = payload.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const userId = (socket as any).userId;
    logger.info(`WebSocket connected: ${userId}`);

    // Join user's personal room
    socket.join(`user:${userId}`);

    // Track online status
    redis.setex(`online:${userId}`, 300, Date.now().toString());

    // Join prediction rooms
    socket.on('join:prediction', (predictionId: string) => {
      socket.join(`prediction:${predictionId}`);
      logger.debug(`User ${userId} joined prediction room ${predictionId}`);
    });

    socket.on('leave:prediction', (predictionId: string) => {
      socket.leave(`prediction:${predictionId}`);
    });

    // Heartbeat to keep online status
    socket.on('heartbeat', () => {
      redis.setex(`online:${userId}`, 300, Date.now().toString());
    });

    socket.on('disconnect', () => {
      logger.info(`WebSocket disconnected: ${userId}`);
      redis.del(`online:${userId}`);
    });
  });

  logger.info('WebSocket server initialized');
  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('WebSocket not initialized');
  }
  return io;
}

// Broadcast helpers
export function broadcastVoteUpdate(predictionId: string, data: any): void {
  if (io) {
    io.to(`prediction:${predictionId}`).emit('vote:update', data);
  }
}

export function broadcastNewComment(predictionId: string, comment: any): void {
  if (io) {
    io.to(`prediction:${predictionId}`).emit('comment:new', comment);
  }
}

export function sendNotification(userId: string, notification: any): void {
  if (io) {
    io.to(`user:${userId}`).emit('notification', notification);
  }
}

export function broadcastPredictionResolved(predictionId: string, data: any): void {
  if (io) {
    io.to(`prediction:${predictionId}`).emit('prediction:resolved', data);
  }
}
