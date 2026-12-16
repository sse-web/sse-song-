import { audioJobService } from '../services/audio-job.service.js';
import { rm } from 'node:fs/promises';
import { normalizeOutputFormat } from '../processors/audio-format.js';
import { ApiError } from '../utils/api-error.js';

export async function createAudioJob(req, res) {
  if (!req.files?.audio?.[0]) throw new ApiError(400, 'AUDIO_FILE_REQUIRED', 'Upload an audio file in the "audio" field.');
  const uploaded = Object.values(req.files ?? {}).flat();
  let tags = {};
  try { tags = req.body.tags ? JSON.parse(req.body.tags) : {}; }
  catch { await Promise.all(uploaded.map((file) => rm(file.path, { force: true }))); throw new ApiError(400, 'INVALID_TAGS_JSON', 'The tags field must contain valid JSON.'); }
  if (!tags || typeof tags !== 'object' || Array.isArray(tags)) {
    await Promise.all(uploaded.map((file) => rm(file.path, { force: true })));
    throw new ApiError(400, 'INVALID_TAGS', 'The tags field must be a JSON object.');
  }
  try { normalizeOutputFormat(req.body.format || 'mp3'); }
  catch (error) { await Promise.all(uploaded.map((file) => rm(file.path, { force: true }))); throw new ApiError(400, error.code || 'UNSUPPORTED_AUDIO_FORMAT', error.message); }
  let job;
  try {
    job = await audioJobService.createFromUpload({ file: req.files.audio[0], artworkFile: req.files.artwork?.[0] ?? null, format: req.body.format, tags, ownerId: req.auth.user.id });
  } catch (error) {
    await Promise.all(uploaded.map((file) => rm(file.path, { force: true })));
    throw error;
  }
  res.status(202).json({ success: true, data: job, message: 'Audio processing job accepted.' });
}

export async function getAudioJob(req, res) {
  const job = await audioJobService.get(req.params.id, req.auth.user.id);
  if (!job) throw new ApiError(404, 'AUDIO_JOB_NOT_FOUND', 'The audio job does not exist or has expired.');
  res.status(200).json({ success: true, data: job });
}

export async function downloadAudioJob(req, res) {
  const file = await audioJobService.getFile(req.params.id, req.auth.user.id);
  if (!file) throw new ApiError(404, 'AUDIO_JOB_NOT_FOUND', 'The audio job does not exist or has expired.');
  if (file.pending) return res.status(409).json({ success: false, code: 'AUDIO_NOT_READY', data: file.job });
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Length', file.sizeBytes);
  res.setHeader('Content-Disposition', `attachment; filename="${file.fileName}"`);
  return res.sendFile(file.path);
}
