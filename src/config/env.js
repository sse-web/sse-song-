import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  SPOTIFY_CLIENT_ID: z.string().default(''),
  SPOTIFY_CLIENT_SECRET: z.string().default(''),
  SPOTIFY_API_BASE_URL: z.string().url().default('https://api.spotify.com/v1'),
  SPOTIFY_ACCOUNTS_BASE_URL: z.string().url().default('https://accounts.spotify.com'),
  SPOTIFY_MARKET: z.string().length(2).default('US'),
  SPOTIFY_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
  REDIS_URL: z.string().url().default('redis://127.0.0.1:6379'),
  AUDIO_QUEUE_NAME: z.string().min(1).default('sse-audio-processing'),
  AUDIO_STORAGE_DIR: z.string().default('./storage'),
  AUDIO_JOB_TTL_MS: z.coerce.number().int().min(60000).default(86400000),
  AUDIO_JOB_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  AUDIO_WORKER_CONCURRENCY: z.coerce.number().int().min(1).max(20).default(2),
  AUDIO_WORKER_RATE_MAX: z.coerce.number().int().min(1).default(5),
  AUDIO_WORKER_RATE_DURATION_MS: z.coerce.number().int().min(1000).default(60000)
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const value = parsed.data;
export const env = Object.freeze({
  ...value,
  CORS_ORIGINS: value.CORS_ORIGINS.split(',').map((item) => item.trim()).filter(Boolean),
  spotifyConfigured: Boolean(value.SPOTIFY_CLIENT_ID && value.SPOTIFY_CLIENT_SECRET)
});
