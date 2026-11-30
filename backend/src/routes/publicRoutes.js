import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { sharedProfile } from '../controllers/shareController.js';

const router = Router();
// No sign-in here, so the limit is per address.
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });
router.get('/profile/:slug', limiter, sharedProfile);

export default router;
