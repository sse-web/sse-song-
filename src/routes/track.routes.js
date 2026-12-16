import { Router } from 'express';
import { z } from 'zod';
import { resolveSpotifyUrl, getTrack, getAlbum, getPlaylist } from '../controllers/track.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { ApiError } from '../utils/api-error.js';

const router = Router();
const resolveSchema = z.object({ url: z.string().url().max(2048) });
const validateResolve = (req, _res, next) => {
  const result = resolveSchema.safeParse(req.body);
  if (!result.success) return next(new ApiError(400, 'VALIDATION_ERROR', 'Request body must contain a valid url.', result.error.flatten()));
  req.body = result.data;
  next();
};

router.post('/resolve', validateResolve, asyncHandler(resolveSpotifyUrl));
router.get('/tracks/:id', asyncHandler(getTrack));
router.get('/albums/:id', asyncHandler(getAlbum));
router.get('/playlists/:id', asyncHandler(getPlaylist));
export default router;
