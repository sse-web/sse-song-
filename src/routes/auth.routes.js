import { Router } from 'express';
import { startLogin, finishLogin, logout, currentUser } from '../controllers/auth.controller.js';
import { asyncHandler } from '../utils/async-handler.js';
import { attachUser, requireAuth } from '../middleware/auth.middleware.js';
import { requireTrustedOrigin } from '../middleware/origin.middleware.js';

const router = Router();
router.get('/auth/login', asyncHandler(startLogin));
router.get('/auth/callback', asyncHandler(finishLogin));
router.get('/auth/me', attachUser, requireAuth, currentUser);
router.post('/auth/logout', requireTrustedOrigin, attachUser, asyncHandler(logout));
export default router;
