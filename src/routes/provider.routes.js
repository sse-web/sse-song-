import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler.js';
import { getProviders, getTrackLyrics, getTrackArtwork } from '../controllers/provider.controller.js';

const router = Router();
router.get('/providers', getProviders);
router.get('/tracks/:id/lyrics', asyncHandler(getTrackLyrics));
router.get('/tracks/:id/artwork', asyncHandler(getTrackArtwork));
export default router;
