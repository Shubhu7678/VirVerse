import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { runReminders, unsubscribe } from '../controllers/reminderController.js';

const router = Router();
const limiter = rateLimit({ windowMs: 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });
router.get('/run', limiter, runReminders);
router.get('/unsubscribe', limiter, unsubscribe);

export default router;
