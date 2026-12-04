import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';

import {
  createQuiz,
  myQuizzes,
  getQuiz,
  getCreatorQuiz,
  publishQuiz,
  updateQuiz,
  analytics
} from '../controllers/quizController.js';
import {
  quizAttemptDetails
} from '../controllers/quizController.js';

const router = Router();

router.get('/my', protect, allow('creator'), myQuizzes);

router.post('/', protect, allow('creator'), createQuiz);

// Answerer fetches a published quiz using its join code
router.get('/code/:code', protect, allow('answerer'), getQuiz);

// Creator fetches the full quiz for editing
router.get('/:id/edit', protect, allow('creator'), getCreatorQuiz);

router.put('/:id', protect, allow('creator'), updateQuiz);

router.post('/:id/publish', protect, allow('creator'), publishQuiz);

router.get('/:id/analytics', protect, allow('creator'), analytics);
router.get('/:id/attempts/:attemptId', protect, allow('creator'), quizAttemptDetails);

export default router;