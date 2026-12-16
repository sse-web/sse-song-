import { Queue, Worker } from 'bullmq';
import { rm } from 'node:fs/promises';
import { audioProcessor } from '../processors/audio-processor.js';
import { redisConnectionOptions } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const cleanupQueue = new Queue(env.AUDIO_QUEUE_NAME, { connection: redisConnectionOptions() });

const worker = new Worker(env.AUDIO_QUEUE_NAME, async (job) => {
  const { inputPath, outputPath, artworkPath, format, tags } = job.data;
  await job.updateProgress(5);
  try {
    const result = await audioProcessor.process({ inputPath, outputPath, format, tags, artworkPath });
    await job.updateProgress(100);
    return { result, outputPath };
  } catch (error) {
    await rm(outputPath, { force: true }).catch(() => {});
    const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts || 1);
    if (finalAttempt) {
      await rm(inputPath, { force: true }).catch(() => {});
      if (artworkPath) await rm(artworkPath, { force: true }).catch(() => {});
    }
    throw error;
  }
}, {
  connection: redisConnectionOptions(),
  concurrency: env.AUDIO_WORKER_CONCURRENCY,
  limiter: { max: env.AUDIO_WORKER_RATE_MAX, duration: env.AUDIO_WORKER_RATE_DURATION_MS }
});

worker.on('completed', async (job) => {
  await rm(job.data.inputPath, { force: true }).catch(() => {});
  if (job.data.artworkPath) await rm(job.data.artworkPath, { force: true }).catch(() => {});
  logger.info({ jobId: job.id }, 'Audio job completed');
});
const cleanupTimer = setInterval(async () => {
  try {
    const jobs = await cleanupQueue.getJobs(['completed', 'failed'], 0, 200);
    const cutoff = Date.now() - env.AUDIO_JOB_TTL_MS;
    for (const job of jobs) {
      if (job.finishedOn && job.finishedOn < cutoff) {
        const outputPath = job.returnvalue?.outputPath || job.data.outputPath;
        if (outputPath) await rm(outputPath, { force: true }).catch(() => {});
        await job.remove().catch((error) => logger.warn({ jobId: job.id, err: error }, 'Could not remove expired audio job'));
      }
    }
  } catch (error) { logger.error({ err: error }, 'Audio job retention cleanup failed'); }
}, 10 * 60 * 1000);
cleanupTimer.unref();

worker.on('failed', (job, error) => logger.error({ jobId: job?.id, err: error }, 'Audio job failed'));
worker.on('error', (error) => logger.error({ err: error }, 'Audio worker error'));

async function shutdown(signal) {
  logger.info({ signal }, 'Stopping audio worker');
  clearInterval(cleanupTimer);
  await worker.close();
  await cleanupQueue.close();
  process.exit(0);
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
logger.info({ concurrency: env.AUDIO_WORKER_CONCURRENCY }, 'Audio worker started');
