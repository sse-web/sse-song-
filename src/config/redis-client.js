import Redis from 'ioredis';
import { env } from './env.js';

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false
});
redis.on('error', (error) => {
  // Avoid logging credentials embedded in the Redis URL.
  console.error('Redis session connection error:', error.message);
});
