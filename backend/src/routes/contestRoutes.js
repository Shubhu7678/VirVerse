import { Router } from 'express';
import protect from '../middleware/auth.js';
import { readLimiter, answerLimiter } from '../middleware/rateLimits.js';
import { today, start, next, answer, leaderboard, history, pastDay } from '../controllers/contestController.js';

const router = Router();

router.use(protect, readLimiter);
router.get('/today', today);
router.get('/leaderboard', leaderboard);
router.get('/history', history);
router.get('/day/:date', pastDay);
router.post('/start', answerLimiter, start);
router.post('/next', answerLimiter, next);
router.post('/answer', answerLimiter, answer);

export default router;
