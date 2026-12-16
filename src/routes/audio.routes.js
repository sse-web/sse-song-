import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createAudioJob, getAudioJob, downloadAudioJob } from '../controllers/audio.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';
import { attachUser, requireAuth } from '../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../middleware/origin.middleware.js';

const router = Router();
const uploadDir = path.join(tmpdir(), 'sse-music-engine-uploads');
mkdirSync(uploadDir, { recursive: true });
const upload = multer({
  dest: uploadDir,
  limits: { fileSize: Number(process.env.MAX_AUDIO_UPLOAD_BYTES || 100 * 1024 * 1024), files: 2 },
  fileFilter(_req, file, callback) {
    const allowed = file.fieldname === 'audio'
      ? /^(audio\/|application\/octet-stream$)/.test(file.mimetype)
      : file.fieldname === 'artwork' && /^image\/(jpeg|png|webp)$/.test(file.mimetype);
    callback(allowed ? null : new ApiError(415, 'UNSUPPORTED_UPLOAD_TYPE', 'Upload an audio file and optional JPEG, PNG or WebP artwork.'), allowed);
  }
});

router.use(attachUser, requireAuth, requireTrustedOrigin);
router.post('/audio/process', upload.fields([{ name: 'audio', maxCount: 1 }, { name: 'artwork', maxCount: 1 }]), asyncHandler(createAudioJob));
router.get('/audio/jobs/:id', asyncHandler(getAudioJob));
router.get('/audio/jobs/:id/file', asyncHandler(downloadAudioJob));
export default router;
