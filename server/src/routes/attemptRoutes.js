
import { Router } from 'express';

import {
  protect,
  optionalAuth,
  allow
} from '../middleware/auth.js';

import {
  startAttempt,
  saveResponse,
  submitAttempt,
  getResult,
  myAttempts
} from '../controllers/attemptController.js';

import { quizJoinLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Start or resume an attempt
// Supports registered users and guests
router.post(
  '/start',
  quizJoinLimiter,
  optionalAuth,
  (req, res, next) => {
    if (req.user && req.user.role !== 'answerer') {
      return res.status(403).json({
        message: 'Only answerers can participate in quizzes.'
      });
    }

    next();
  },
  startAttempt
);

// Save an answer
router.put(
  '/:id/responses/:questionId',
  optionalAuth,
  saveResponse
);

// Submit an attempt
router.post(
  '/:id/submit',
  optionalAuth,
  submitAttempt
);

// Get result
router.get(
  '/:id/result',
  optionalAuth,
  getResult
);

// Registered answerer's attempt history
router.get(
  '/my',
  protect,
  allow('answerer'),
  myAttempts
);

export default router;
