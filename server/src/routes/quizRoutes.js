
import { Router } from 'express';
import { protect, optionalAuth, allow } from '../middleware/auth.js';

import {
  createQuiz,
  myQuizzes,
  getQuiz,
  getCreatorQuiz,
  publishQuiz,
  updateQuiz,
  analytics,
  quizAttemptDetails,
  toggleQuizActive
} from '../controllers/quizController.js';

const router = Router();

router.get('/my', protect, allow('creator'), myQuizzes);

router.post('/', protect, allow('creator'), createQuiz);

// Public quiz lookup works without login.
// Private quiz access is checked inside getQuiz.
router.get('/code/:code', optionalAuth, getQuiz);

// Creator routes
router.get('/:id/edit', protect, allow('creator'), getCreatorQuiz);

router.put('/:id', protect, allow('creator'), updateQuiz);

router.post('/:id/publish', protect, allow('creator'), publishQuiz);

router.patch('/:id/active', protect, allow('creator'), toggleQuizActive);

router.get('/:id/analytics', protect, allow('creator'), analytics);

router.get(
  '/:id/attempts/:attemptId',
  protect,
  allow('creator'),
  quizAttemptDetails
);

export default router;
