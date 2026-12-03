import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { deleteMessage, imageUploadSignature, listMessages, muteUser, presence, reactToMessage, reportPresence, sendMessage, unreadCount } from '../controllers/chatController.js';
import protect from '../middleware/auth.js';
import requireAdmin from '../middleware/admin.js';
import { handleValidation } from '../middleware/validate.js';

const router = Router();
const perUser = (req) => String(req.user._id);

// A few messages in a burst, and a steady ceiling per minute.
const burstLimiter = rateLimit({ windowMs: 5000, limit: 3, keyGenerator: perUser, standardHeaders: true, legacyHeaders: false, message: { message: 'You are sending messages too fast.' } });
const minuteLimiter = rateLimit({ windowMs: 60 * 1000, limit: 20, keyGenerator: perUser, standardHeaders: true, legacyHeaders: false, message: { message: 'You are sending messages too fast.' } });
// Reading is polled, so it gets a generous ceiling that still stops a runaway client.
const readLimiter = rateLimit({ windowMs: 60 * 1000, limit: 40, keyGenerator: perUser, standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });

router.get('/', protect, readLimiter, listMessages);
router.post('/', protect, burstLimiter, minuteLimiter, body('text').optional({ values: 'null' }).isString().withMessage('Write a message'), handleValidation, sendMessage);
router.post('/upload-signature', protect, requireAdmin, readLimiter, imageUploadSignature);
const reactLimiter = rateLimit({ windowMs: 60 * 1000, limit: 40, keyGenerator: perUser, standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });
router.post('/:id/react', protect, reactLimiter, reactToMessage);
router.get('/unread', protect, readLimiter, unreadCount);
router.get('/presence', protect, readLimiter, presence);
// Sent on every page change and every 30 s from each open tab, so it has its own allowance.
const presenceLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, keyGenerator: perUser, standardHeaders: true, legacyHeaders: false, message: { message: 'Slow down for a moment.' } });
router.post('/presence', protect, presenceLimiter, reportPresence);
router.delete('/:id', protect, deleteMessage);
router.post('/mute/:userId', protect, requireAdmin, muteUser);

export default router;
