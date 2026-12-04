import { Router } from 'express';
import { protect, allow } from '../middleware/auth.js';
import { startAttempt, saveResponse, submitAttempt, getResult, myAttempts } from '../controllers/attemptController.js';
const router = Router();
router.use(protect, allow('answerer'));
router.post('/start', startAttempt); router.put('/:id/responses/:questionId', saveResponse); router.post('/:id/submit', submitAttempt); router.get('/:id/result', getResult); router.get('/my', myAttempts);
export default router;
