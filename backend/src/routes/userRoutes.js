import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import protect from '../middleware/auth.js';
import { publicProfile } from '../controllers/publicProfileController.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 60, keyGenerator: (req) => String(req.user._id), standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });
router.get('/:id', protect, limiter, publicProfile);

export default router;
