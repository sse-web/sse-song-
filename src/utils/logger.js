import pino from 'pino';
import { env } from '../config/env.js';

export const logger = pino({
  level: env.LOG_LEVEL,
  redact: {
    paths: ['req.headers.authorization', 'headers.authorization', '*.client_secret', '*.access_token'],
    censor: '[REDACTED]'
  },
  base: { service: 'sse-music-engine' },
  timestamp: pino.stdTimeFunctions.isoTime
});
