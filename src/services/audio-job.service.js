import { randomUUID } from 'node:crypto';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { audioQueue } from '../queues/audio.queue.js';
import { env } from '../config/env.js';

const ROOT = path.resolve(env.AUDIO_STORAGE_DIR);
const INPUT_DIR = path.join(ROOT, 'incoming');
const OUTPUT_DIR = path.join(ROOT, 'processed');
await Promise.all([mkdir(INPUT_DIR, { recursive: true }), mkdir(OUTPUT_DIR, { recursive: true })]);

function safeJob(job, state) {
  if (!job) return null;
  return {
    id: job.id,
    status: state,
    progress: job.progress ?? 0,
    createdAt: new Date(job.timestamp).toISOString(),
    updatedAt: new Date(job.finishedOn || job.processedOn || job.timestamp).toISOString(),
    input: { fileName: job.data.originalName, sizeBytes: job.data.sizeBytes },
    output: job.returnvalue?.result ? {
      ...job.returnvalue.result,
      downloadUrl: `/api/v1/audio/jobs/${job.id}/file`
    } : null,
    error: job.failedReason ? { code: 'AUDIO_PROCESSING_FAILED', message: job.failedReason } : null
  };
}

export class AudioJobService {
  async createFromUpload({ file, artworkFile = null, format, tags = {}, ownerId }) {
    const id = randomUUID();
    const extension = path.extname(file.originalname).slice(0, 10) || '.audio';
    const inputPath = path.join(INPUT_DIR, `${id}${extension}`);
    const outputFormat = String(format || 'mp3').toLowerCase();
    const outputPath = path.join(OUTPUT_DIR, `${id}.${outputFormat}`);
    const artworkPath = artworkFile ? path.join(INPUT_DIR, `${id}-art${path.extname(artworkFile.originalname).slice(0, 10) || '.img'}`) : null;
    try {
      await rename(file.path, inputPath);
      if (artworkFile) await rename(artworkFile.path, artworkPath);
      const job = await audioQueue.add('process-audio', {
        inputPath, outputPath, artworkPath, format: outputFormat, tags,
        originalName: path.basename(file.originalname), sizeBytes: file.size, ownerId
      }, { jobId: id });
      return safeJob(job, 'waiting');
    } catch (error) {
      await Promise.all([rm(inputPath, { force: true }), ...(artworkPath ? [rm(artworkPath, { force: true })] : [])]);
      throw error;
    }
  }

  async get(id, ownerId) {
    const job = await audioQueue.getJob(id);
    if (!job || job.data.ownerId !== ownerId) return null;
    return safeJob(job, await job.getState());
  }

  async getFile(id, ownerId) {
    const job = await audioQueue.getJob(id);
    if (!job || job.data.ownerId !== ownerId) return null;
    const state = await job.getState();
    if (state !== 'completed' || !job.returnvalue?.result || !job.returnvalue?.outputPath) {
      return { pending: true, job: safeJob(job, state) };
    }
    const outputPath = job.returnvalue.outputPath;
    try {
      const fileStat = await stat(outputPath);
      return {
        path: outputPath,
        fileName: job.returnvalue.result.fileName,
        mimeType: job.returnvalue.result.format.mimeType,
        sizeBytes: fileStat.size
      };
    } catch {
      return { pending: true, job: safeJob(job, 'expired') };
    }
  }
}

export const audioJobService = new AudioJobService();
