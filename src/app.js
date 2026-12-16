import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import trackRoutes from './routes/track.routes.js';
import providerRoutes from './routes/provider.routes.js';
import audioRoutes from './routes/audio.routes.js';
import authRoutes from './routes/auth.routes.js';
import { notFoundHandler } from './middleware/not-found.middleware.js';
import { errorHandler } from './middleware/error.middleware.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  credentials: true,
  origin(origin, callback) {
    if (!origin || env.CORS_ORIGINS.includes('*') || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  }
}));
app.use(express.json({ limit: '16kb' }));
app.use(pinoHttp({ logger }));
app.use(rateLimit({ windowMs: env.RATE_LIMIT_WINDOW_MS, limit: env.RATE_LIMIT_MAX, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'sse-music-engine',
    status: 'healthy',
    timestamp: new Date().toISOString(),
    providers: {
      spotify: env.spotifyConfigured ? 'configured' : 'not_configured',
      lyrics: 'available',
      artwork: 'available',
      audio: 'authorized_upload_processing_available', queue: 'redis_backed', oauth: env.oauthConfigured ? 'configured' : 'needs_configuration'
    }
  });
});
app.use('/api/v1', authRoutes);
app.use('/api/v1', trackRoutes);
app.use('/api/v1', providerRoutes);
app.use('/api/v1', audioRoutes);
app.use(notFoundHandler);
app.use(errorHandler);
