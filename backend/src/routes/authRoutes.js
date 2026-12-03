import { setSharing } from '../controllers/shareController.js';
import { completeOnboarding } from '../controllers/onboardingController.js';
import { setNotifications } from '../controllers/reminderController.js';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { signup, verifySignup, resendSignupCode, login, googleLogin, logout, me, startDemoSession, forgotPassword, resetPassword, updatePreferences } from '../controllers/authController.js';
import { addAvatar, avatarSignature, selectAvatar } from '../controllers/avatarController.js';
import protect from '../middleware/auth.js';
import { accountLoginLimiter } from '../middleware/rateLimits.js';
import { signupRules, loginRules, forgotPasswordRules, resetPasswordRules, verifySignupRules, resendSignupRules, handleValidation } from '../middleware/validate.js';

const router = Router();

// Per network address. A classroom shares one, so this is loose; accountLoginLimiter guards each account.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts, please try again later' },
});

const demoLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many demo sessions started. Please try again later.' },
});

const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many sign-up attempts. Please try again later.' },
});

const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many reset requests. Please try again in an hour.' },
});

router.post('/forgot-password', resetLimiter, forgotPasswordRules, handleValidation, forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordRules, handleValidation, resetPassword);
router.post('/signup', signupLimiter, signupRules, handleValidation, signup);
router.post('/signup/verify', authLimiter, verifySignupRules, handleValidation, verifySignup);
router.post('/signup/resend', signupLimiter, resendSignupRules, handleValidation, resendSignupCode);
router.post('/login', authLimiter, accountLoginLimiter, loginRules, handleValidation, login);
router.post(
  '/google',
  authLimiter,
  body('credential').isString().isLength({ min: 20, max: 4096 }).withMessage('Google credential is required'),
  handleValidation,
  googleLogin,
);
router.post('/logout', logout);
router.post('/demo', demoLimiter, startDemoSession);
const preferencesLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'You are saving settings too fast. Please wait a moment.' },
});

router.get('/me', protect, me);
router.put('/preferences', protect, preferencesLimiter, updatePreferences);
router.put('/share', protect, preferencesLimiter, setSharing);
router.post('/onboarding', protect, preferencesLimiter, completeOnboarding);
router.put('/notifications', protect, preferencesLimiter, setNotifications);

// Profile photos: ask for permission, report the upload, then switch between photos.
const avatarLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many photo changes. Please try again later.' },
});
router.post('/avatar/signature', protect, avatarLimiter, avatarSignature);
router.post('/avatar', protect, avatarLimiter, body('publicId').isString().isLength({ min: 10, max: 120 }), handleValidation, addAvatar);
router.put('/avatar', protect, avatarLimiter, body('publicId').custom((value) => value === null || (typeof value === 'string' && value.length <= 120)), handleValidation, selectAvatar);

export default router;
