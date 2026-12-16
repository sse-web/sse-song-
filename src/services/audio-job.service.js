import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { audioProcessor } from '../processors/audio-processor.js';
import { logger } from '../utils/logger.js';

const ROOT = path.resolve(process.env.AUDIO_STORAGE_DIR || './storage');
const INPUT_DIR = path.join(ROOT, 'incoming');
const OUTPUT_DIR = path.join(ROOT, 'processed');
const jobs = new Map();
const JOB_TTL_MS = Number(process.env.AUDIO_JOB_TTL_MS || 24 * 60 * 60 * 1000);

await Promise.all([mkdir(INPUT_DIR, { recursive: true }), mkdir(OUTPUT_DIR, { recursive: true })]);

function publicJob(job) {
  const { outputPath, inputPath, artworkPath, ...safe } = job;
  return safe;
}

function cleanupExpired() {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (now - new Date(job.createdAt).getTime() > JOB_TTL_MS) {
      jobs.delete(id);
      for (const file of [job.inputPath, job.outputPath, job.artworkPath]) if (file) rm(file, { force: true }).catch(() => {});
    }
  }
}

export class AudioJobService {
  constructor({ processor = audioProcessor } = {}) { this.processor = processor; }

  async createFromUpload({ file, artworkFile = null, format, tags = {} }) {
    cleanupExpired();
    const id = randomUUID();
    const inputPath = path.join(INPUT_DIR, `${id}${path.extname(file.originalname).slice(0, 10) || '.audio'}`);
    const outputFormat = String(format || 'mp3').toLowerCase();
    const outputPath = path.join(OUTPUT_DIR, `${id}.${outputFormat}`);
    const artworkPath = artworkFile ? path.join(INPUT_DIR, `${id}-art${path.extname(artworkFile.originalname).slice(0, 10) || '.img'}`) : null;
    await rename(file.path, inputPath);
    if (artworkFile) await rename(artworkFile.path, artworkPath);
    const job = {
      id, status: 'queued', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      input: { fileName: path.basename(file.originalname), sizeBytes: file.size },
      output: null, error: null, inputPath, outputPath, artworkPath
    };
    jobs.set(id, job);
    this.#run(job, { format: outputFormat, tags, artworkPath }).catch((error) => logger.error({ err: error, jobId: id }, 'Audio processing job failed'));
    return publicJob(job);
  }

  async #run(job, options) {
    job.status = 'processing'; job.updatedAt = new Date().toISOString();
    try {
      const result = await this.processor.process({ inputPath: job.inputPath, outputPath: job.outputPath, ...options });
      job.status = 'completed'; job.output = { ...result, downloadUrl: `/api/v1/audio/jobs/${job.id}/file` };
    } catch (error) {
      job.status = 'failed'; job.error = { code: error.code || 'AUDIO_PROCESSING_FAILED', message: error.message };
      await rm(job.outputPath, { force: true }).catch(() => {});
    } finally {
      await rm(job.inputPath, { force: true }).catch(() => {});
      if (job.artworkPath) await rm(job.artworkPath, { force: true }).catch(() => {});
      job.updatedAt = new Date().toISOString();
    }
  }

  get(id) { cleanupExpired(); const job = jobs.get(id); return job ? publicJob(job) : null; }

  async getFile(id) {
    cleanupExpired();
    const job = jobs.get(id);
    if (!job) return null;
    if (job.status !== 'completed' || !job.outputPath || !existsSync(job.outputPath)) return { pending: true, job: publicJob(job) };
    return { path: job.outputPath, fileName: job.output.fileName, mimeType: job.output.format.mimeType, sizeBytes: (await stat(job.outputPath)).size };
  }
}

export const audioJobService = new AudioJobService();
