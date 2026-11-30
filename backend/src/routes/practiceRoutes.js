import { Router } from 'express';
import protect from '../middleware/auth.js';
import { overview, section, answer, reveal } from '../controllers/practiceController.js';

const router = Router();

router.use(protect);
router.get('/:language', overview);
router.get('/:language/sections/:section', section);
router.post('/:language/questions/:id/answer', answer);
router.post('/:language/questions/:id/reveal', reveal);

export default router;
