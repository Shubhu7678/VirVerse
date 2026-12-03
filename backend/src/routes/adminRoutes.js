import { Router } from 'express';
import protect from '../middleware/auth.js';
import { readLimiter } from '../middleware/rateLimits.js';
import requireAdmin from '../middleware/admin.js';
import { analytics, stats, listStudents, getStudent, listStudentSubmissions, updateAccess, updateLevels, listLogs, updateStudent, resetStudentPassword, setStudentDisabled, deleteStudent, listEmails, runnerStatus } from '../controllers/adminController.js';
import { studentEditRules, handleValidation } from '../middleware/validate.js';
import { adminDays, adminDay, adminSaveDay, adminShuffleDay, adminDeleteDay, adminPlanDays } from '../controllers/contestController.js';

const router = Router();
router.use(protect, requireAdmin, readLimiter);

// Throws on purpose so an admin can check that error monitoring is connected (it shows up in Sentry).
router.post('/monitoring-test', () => { throw new Error('Monitoring test from the admin panel. Nothing is wrong.'); });
router.get('/stats', stats);
router.get('/analytics', analytics);
router.get('/logs', listLogs);
router.get('/emails', listEmails);
router.get('/runner', runnerStatus);
router.get('/students', listStudents);
router.get('/students/:id', getStudent);
router.get('/students/:id/submissions', listStudentSubmissions);
router.put('/students/:id/access', updateAccess);
router.put('/students/:id/levels', updateLevels);
router.patch('/students/:id', studentEditRules, handleValidation, updateStudent);
router.post('/students/:id/reset-password', resetStudentPassword);
router.post('/students/:id/disable', setStudentDisabled);
router.post('/students/:id/enable', setStudentDisabled);
router.delete('/students/:id', deleteStudent);
router.get('/contest/days', adminDays);
router.get('/contest/days/:date', adminDay);
router.put('/contest/days/:date', adminSaveDay);
router.post('/contest/days/:date/shuffle', adminShuffleDay);
router.post('/contest/plan', adminPlanDays);
router.delete('/contest/days/:date', adminDeleteDay);

export default router;
