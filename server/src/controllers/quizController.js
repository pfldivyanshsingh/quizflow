import Quiz from '../models/Quiz.js';
import Attempt from '../models/Attempt.js';
import { makeCode, safeQuiz } from '../utils.js';

function validateQuestions(questions = []) {
  if (!Array.isArray(questions) || questions.length === 0) return 'Add at least one question';
  for (const q of questions) {
    if (!q.text?.trim() || !Array.isArray(q.options) || q.options.length < 2) return 'Each question needs text and at least two options';
    if (!q.options.some(o => o.isCorrect)) return 'Select at least one correct answer for every question';
    if (q.type !== 'multiple' && q.options.filter(o => o.isCorrect).length !== 1) return 'Single-answer questions must have exactly one correct option';
  }
  return null;
}

export async function createQuiz(req, res) {
  const error = validateQuestions(req.body.questions);
  if (error) return res.status(400).json({ message: error });
  const quiz = await Quiz.create({ ...req.body, creator: req.user._id, code: makeCode(), status: 'draft' });
  res.status(201).json({ quiz });
}
export async function myQuizzes(req, res) {
  const quizzes = await Quiz.find({ creator: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json({ quizzes: await Promise.all(quizzes.map(async q => ({ ...q, participantCount: await Attempt.countDocuments({ quiz: q._id, status: 'submitted' }) }))) });
}
export async function getQuiz(req, res) {
  const quiz = await Quiz.findOne({ code: req.params.code, status: 'published' });
  if (!quiz) return res.status(404).json({ message: 'Quiz not found or not published' });
  if (quiz.access === 'private' && !quiz.creator.equals(req.user?._id)) return res.status(403).json({ message: 'This quiz is private' });
  res.json({ quiz: safeQuiz(quiz) });
}
// Get quiz details for creator editing
export async function getCreatorQuiz(req, res) {
  const quiz = await Quiz.findOne({
    _id: req.params.id,
    creator: req.user._id
  });

  if (!quiz) {
    return res.status(404).json({
      message: 'Quiz not found'
    });
  }

  res.json({ quiz });
}
export async function quizAttemptDetails(req, res) {
  const quiz = await Quiz.findOne({
    _id: req.params.id,
    creator: req.user._id
  });

  if (!quiz) {
    return res.status(404).json({ message: 'Quiz not found' });
  }

  const attempt = await Attempt.findOne({
    _id: req.params.attemptId,
    quiz: quiz._id
  }).populate('participant', 'name email');

  if (!attempt) {
    return res.status(404).json({ message: 'Attempt not found' });
  }

  const submitted = attempt.status === 'submitted';

  let negativeMarksDeducted = 0;

  const review = quiz.questions.map((q, index) => {
    const response = attempt.responses.find(
      r => String(r.questionId) === String(q._id)
    );

    const selectedIds = (response?.selectedOptionIds || []).map(String);
    const correctIds = q.options
      .filter(o => o.isCorrect)
      .map(o => String(o._id));

    const answered = selectedIds.length > 0;
    const isCorrect =
      answered &&
      selectedIds.length === correctIds.length &&
      selectedIds.every(id => correctIds.includes(id));

    const marksAwarded = !submitted
      ? null
      : !answered
        ? 0
        : isCorrect
          ? q.marks
          : -q.negativeMarks;

    if (submitted && answered && !isCorrect) {
      negativeMarksDeducted += q.negativeMarks;
    }

    return {
      questionNumber: index + 1,
      questionId: q._id,
      question: q.text,
      type: q.type,
      marks: q.marks,
      negativeMarks: q.negativeMarks,
      marksAwarded,
      isAnswered: answered,
      isCorrect: submitted ? isCorrect : null,
      selectedOptions: q.options
        .filter(o => selectedIds.includes(String(o._id)))
        .map(o => o.text),
      options: q.options.map(o => ({
        id: o._id,
        text: o.text,
        selected: selectedIds.includes(String(o._id)),
        isCorrect: submitted ? o.isCorrect : null
      })),
      explanation: submitted ? q.explanation : null
    };
  });

  res.json({
    participant: attempt.participant,
    quizTitle: quiz.title,
    status: attempt.status,
    score: attempt.score,
    totalMarks: attempt.totalMarks,
    percentage: submitted && attempt.totalMarks
      ? Math.round(attempt.score / attempt.totalMarks * 100)
      : null,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,
    negativeMarksDeducted: submitted ? negativeMarksDeducted : null,
    startedAt: attempt.startedAt,
    submittedAt: attempt.submittedAt,
    review
  });
}




export async function publishQuiz(req, res) {
  const quiz = await Quiz.findOne({ _id: req.params.id, creator: req.user._id });
  if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
  const error = validateQuestions(quiz.questions);
  if (error) return res.status(400).json({ message: error });
  quiz.status = 'published'; await quiz.save();
  res.json({ quiz });
}

export async function updateQuiz(req, res) {
  try {
    const quiz = await Quiz.findOne({
      _id: req.params.id,
      creator: req.user._id
    });

    if (!quiz) {
      return res.status(404).json({ message: 'Quiz not found' });
    }

    const activeAttempt = await Attempt.exists({
      quiz: quiz._id,
      status: 'in_progress'
    });

    if (activeAttempt) {
      return res.status(409).json({
        message: 'Cannot edit quiz while participants have active attempts.'
      });
    }

    const allowed = [
      'title',
      'description',
      'durationMinutes',
      'access',
      'maxAttempts',
      'resultsMode'
    ];

    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        quiz[key] = req.body[key];
      }
    }

    if (req.body.questions !== undefined) {
      const normalize = questions =>
        questions.map(q => ({
          text: q.text,
          type: q.type,
          marks: q.marks,
          negativeMarks: q.negativeMarks,
          explanation: q.explanation || '',
          options: q.options.map(o => ({
            text: o.text,
            isCorrect: !!o.isCorrect
          }))
        }));

      const questionsChanged =
        JSON.stringify(normalize(req.body.questions)) !==
        JSON.stringify(normalize(quiz.questions));

      if (questionsChanged) {
        const submittedAttempt = await Attempt.exists({
          quiz: quiz._id,
          status: 'submitted'
        });

        if (submittedAttempt) {
          return res.status(409).json({
            message: 'Question editing is disabled because this quiz already has submitted attempts. You can still edit quiz settings.'
          });
        }

        const error = validateQuestions(req.body.questions);

        if (error) {
          return res.status(400).json({ message: error });
        }

        quiz.questions = req.body.questions;
      }
    }

    await quiz.save();

    res.json({
      message: 'Quiz updated successfully',
      quiz
    });

  } catch (error) {
    console.error('Update quiz error:', error);

    res.status(500).json({
      message: 'Failed to update quiz',
      error: error.message
    });
  }
}

export async function analytics(req, res) {
  const quiz = await Quiz.findOne({ _id: req.params.id, creator: req.user._id });
  if (!quiz) return res.status(404).json({ message: 'Quiz not found' });
  const attempts = await Attempt.find({ quiz: quiz._id, status: 'submitted' }).populate('participant', 'name email').lean();
  const avg = attempts.length ? attempts.reduce((s, a) => s + a.score, 0) / attempts.length : 0;
  const questions = quiz.questions.map(q => {
    let correct = 0, answered = 0;
    for (const a of attempts) {
      const r = a.responses.find(x => String(x.questionId) === String(q._id));
      if (r?.selectedOptionIds?.length) { answered++; if (r.isCorrect) correct++; }
    }
    return { questionId: q._id, text: q.text, answered, correct, accuracy: answered ? Math.round(correct / answered * 100) : 0 };
  });
  res.json({ totalParticipants: attempts.length, averageScore: Math.round(avg * 100) / 100, highestScore: Math.max(0, ...attempts.map(a => a.score)), attempts: attempts.map(a => ({
  attemptId: a._id,
  participant: a.participant,
  score: a.score,
  totalMarks: a.totalMarks,
  submittedAt: a.submittedAt,
  status: a.status
})), questions });
}
