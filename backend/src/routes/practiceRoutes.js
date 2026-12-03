import { Router } from 'express';
import protect from '../middleware/auth.js';
import { answerLimiter, readLimiter } from '../middleware/rateLimits.js';
import { overview, section, answer, reveal } from '../controllers/practiceController.js';

const router = Router();

router.use(protect, readLimiter);
router.get('/:language', overview);
router.get('/:language/sections/:section', section);
router.post('/:language/questions/:id/answer', answerLimiter, answer);
router.post('/:language/questions/:id/reveal', answerLimiter, reveal);

export default router;
