import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { createServer } from 'http';

import { env } from './config/env';
import { testConnection } from './config/database';
import { connectRedis } from './config/redis';
import { initWebSocket } from './websocket';
import { initJobs } from './jobs';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { globalRateLimiter } from './middleware/rateLimiter';
import { logger } from './utils/logger';

// Route imports
import authRoutes from './routes/auth';
import userRoutes from './routes/users';
import predictionRoutes from './routes/predictions';
import commentRoutes from './routes/comments';
import leagueRoutes from './routes/leagues';
import challengeRoutes from './routes/challenges';
import notificationRoutes from './routes/notifications';

const app = express();
const httpServer = createServer(app);

// Security middleware
app.use(helmet());
app.use(cors({
  origin: env.clientUrl,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Request parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// Logging
if (env.isDev) {
  app.use(morgan('dev'));
} else {
  app.use(morgan('combined'));
}

// Rate limiting
app.use(globalRateLimiter);

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'crowdplay-api',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/predictions', predictionRoutes);
app.use('/api', commentRoutes); // Handles /api/predictions/:id/comments and /api/comments/:id/*
app.use('/api/leagues', leagueRoutes);
app.use('/api/challenges', challengeRoutes);
app.use('/api/notifications', notificationRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

// Server startup
async function start(): Promise<void> {
  try {
    // Connect to database
    const dbConnected = await testConnection();
    if (!dbConnected) {
      logger.warn('Database connection failed - server starting without DB');
    }

    // Connect to Redis
    await connectRedis();

    // Initialize WebSocket
    initWebSocket(httpServer);

    // Initialize job queues (only if Redis is available)
    if (!env.isTest) {
      try {
        await initJobs();
      } catch (error) {
        logger.warn('Job queue initialization failed - continuing without jobs', error);
      }
    }

    // Start HTTP server
    httpServer.listen(env.port, () => {
      logger.info(`CrowdPlay API server running on port ${env.port}`);
      logger.info(`Environment: ${env.nodeEnv}`);
      logger.info(`Health check: http://localhost:${env.port}/health`);
    });
  } catch (error) {
    logger.error('Failed to start server', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down...');
  httpServer.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down...');
  httpServer.close(() => {
    process.exit(0);
  });
});

start();

export { app, httpServer };
