import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { redisConnectionOptions } from '../config/redis.js';

export const audioQueue = new Queue(env.AUDIO_QUEUE_NAME, {
  connection: redisConnectionOptions(),
  defaultJobOptions: {
    attempts: env.AUDIO_JOB_ATTEMPTS,
    backoff: { type: 'exponential', delay: 3000 },
    removeOnComplete: false,
    removeOnFail: false
  }
});
