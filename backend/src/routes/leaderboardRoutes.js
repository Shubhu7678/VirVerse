import { Router } from 'express';
import protect from '../middleware/auth.js';
import { readLimiter } from '../middleware/rateLimits.js';
import { leaderboard } from '../controllers/leaderboardController.js';

const router = Router();
router.get('/', protect, readLimiter, leaderboard);

export default router;
