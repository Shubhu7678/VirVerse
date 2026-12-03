import { Router } from 'express';
import { listTasks, overview, getTask, getTaskSolution, similarTasks, topicSocialHandler, listSolutions, likeSolution } from '../controllers/taskController.js';
import protect from '../middleware/auth.js';
import { readLimiter, answerLimiter } from '../middleware/rateLimits.js';

const router = Router();

router.use(protect, readLimiter);
router.get('/', listTasks);
router.get('/overview', overview);
router.get('/social', topicSocialHandler);
router.get('/:slug/solution', getTaskSolution);
router.get('/:slug/similar', similarTasks);
router.get('/:slug/solutions', listSolutions);
router.post('/:slug/solutions/:id/like', answerLimiter, likeSolution);
router.get('/:slug', getTask);

export default router;
