
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';

import Quiz from '../models/Quiz.js';
import Attempt from '../models/Attempt.js';
import { safeQuiz } from '../utils.js';


// Compare selected and correct options
function sameSet(a, b) {
  if (a.length !== b.length) return false;

  const first = [...a].map(String).sort();
  const second = [...b].map(String).sort();

  return first.every((value, index) => value === second[index]);
}


// Get marks for a question
function getCorrectMarks(quiz, question) {
  return Number(
    quiz.correctMarks ?? question.marks ?? 0
  );
}

function getNegativeMarks(quiz, question) {
  return Number(
    quiz.correctMarks != null
      ? quiz.negativeMarks ?? 0
      : question.negativeMarks ?? 0
  );
}


// Calculate total marks
function calculateTotalMarks(quiz) {
  if (quiz.correctMarks != null) {
    return quiz.questions.length * Number(quiz.correctMarks);
  }

  return quiz.questions.reduce(
    (sum, question) => sum + Number(question.marks || 0),
    0
  );
}


// Generate a secure guest attempt token
function generateGuestToken(attempt) {
  return jwt.sign(
    {
      type: 'guest_attempt',
      attemptId: String(attempt._id)
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}


// Verify guest attempt token
function verifyGuestToken(req) {
  try {
    const token = req.headers['x-guest-token'];

    if (!token) return null;

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    if (decoded.type !== 'guest_attempt') {
      return null;
    }

    return decoded;
  } catch {
    return null;
  }
}


// Find an attempt belonging to the logged-in user
// or the guest holding its secure token
async function findParticipantAttempt(req, attemptId, status) {
  if (!mongoose.isValidObjectId(attemptId)) {
    return null;
  }

  if (req.user) {
    return Attempt.findOne({
      _id: attemptId,
      participant: req.user._id,
      status
    });
  }

  const decoded = verifyGuestToken(req);

  if (
    !decoded ||
    decoded.attemptId !== String(attemptId)
  ) {
    return null;
  }

  return Attempt.findOne({
    _id: attemptId,
    participant: null,
    status
  });
}


// Start or resume an attempt
export async function startAttempt(req, res) {
  try {
    const quiz = await Quiz.findOne({
  code: String(req.body.code || '').trim().toUpperCase(),
  status: 'published'
});
    if (req.user && req.user.role !== 'answerer') {
  return res.status(403).json({
    message: 'Only answerers can participate in quizzes.'
  });
}

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    let attempt;
    let guestAttemptToken = null;

    // Private quizzes require login
    if (quiz.access === 'private' && !req.user) {
      return res.status(401).json({
        message: 'Please log in to join this private quiz.'
      });
    }

    // Registered participant
    if (req.user) {
      attempt = await Attempt.findOne({
        quiz: quiz._id,
        participant: req.user._id,
        status: 'in_progress'
      });

      if (!attempt) {
        if (quiz.isActive === false) {
          return res.status(403).json({
            message: 'This quiz is currently inactive.'
          });
        }

        const count = await Attempt.countDocuments({
          quiz: quiz._id,
          participant: req.user._id,
          status: 'submitted'
        });

        if (count >= quiz.maxAttempts) {
          return res.status(409).json({
            message: 'You have used all allowed attempts'
          });
        }

        attempt = await Attempt.create({
          quiz: quiz._id,
          participant: req.user._id,
          totalMarks: calculateTotalMarks(quiz)
        });
      }
    }

    // Guest participant
    else {
      if (quiz.access !== 'public') {
        return res.status(403).json({
          message: 'Only registered users can join private quizzes.'
        });
      }

      const guestName = String(
        req.body.guestName || ''
      ).trim();

      const guestEmail = String(
        req.body.guestEmail || ''
      ).trim().toLowerCase();

      if (!guestName || !guestEmail) {
        return res.status(400).json({
          message: 'Please provide your name and email address.'
        });
      }

      if (guestName.length > 100) {
        return res.status(400).json({
          message: 'Name cannot exceed 100 characters.'
        });
      }

      if (
        guestEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)
      ) {
        return res.status(400).json({
          message: 'Please provide a valid email address.'
        });
      }

      // Resume an existing attempt using its secure token
      const decoded = verifyGuestToken(req);

      if (decoded) {
        attempt = await Attempt.findOne({
          _id: decoded.attemptId,
          quiz: quiz._id,
          participant: null,
          guestEmail,
          status: 'in_progress'
        });

        if (!attempt) {
          return res.status(401).json({
            message: 'Invalid guest attempt session.'
          });
        }

        guestAttemptToken = req.headers['x-guest-token'];
      }

      // No token: check whether an attempt already exists
      else {
        const existingAttempt = await Attempt.findOne({
          quiz: quiz._id,
          participant: null,
          guestEmail,
          status: 'in_progress'
        });

        if (existingAttempt) {
          return res.status(409).json({
            message: 'An attempt with this email is already in progress. Please resume it using your original browser session.'
          });
        }

        if (quiz.isActive === false) {
          return res.status(403).json({
            message: 'This quiz is currently inactive.'
          });
        }

        const count = await Attempt.countDocuments({
          quiz: quiz._id,
          participant: null,
          guestEmail,
          status: 'submitted'
        });

        if (count >= quiz.maxAttempts) {
          return res.status(409).json({
            message: 'You have used all allowed attempts.'
          });
        }

        attempt = await Attempt.create({
          quiz: quiz._id,
          participant: null,
          guestName,
          guestEmail,
          totalMarks: calculateTotalMarks(quiz)
        });

        guestAttemptToken = generateGuestToken(attempt);
      }
    }

    res.json({
      attempt,
      quiz: safeQuiz(quiz),
      ...(guestAttemptToken && { guestAttemptToken })
    });

  } catch (error) {
    console.error('Start attempt error:', error);

    res.status(500).json({
      message: error.message
    });
  }
}


// Save an answer
export async function saveResponse(req, res) {
  try {
    const attempt = await findParticipantAttempt(
      req,
      req.params.id,
      'in_progress'
    );

    if (!attempt) {
      return res.status(404).json({
        message: 'Active attempt not found or invalid session.'
      });
    }

    const quiz = await Quiz.findById(attempt.quiz);

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    const deadline =
      new Date(attempt.startedAt).getTime() +
      quiz.durationMinutes * 60000;

    if (Date.now() > deadline) {
      return res.status(409).json({
        message: 'Time is up. Submit your attempt'
      });
    }

    const question = quiz.questions.id(
      req.params.questionId
    );

    if (!question) {
      return res.status(404).json({
        message: 'Question not found'
      });
    }

    const ids = Array.isArray(req.body.selectedOptionIds)
      ? [...new Set(req.body.selectedOptionIds.map(String))]
      : [];

    if (ids.some(id => !question.options.id(id))) {
      return res.status(400).json({
        message: 'Invalid option selected'
      });
    }

    if (question.type !== 'multiple' && ids.length > 1) {
      return res.status(400).json({
        message: 'Select only one option'
      });
    }

    const existing = attempt.responses.find(
      response =>
        String(response.questionId) === String(question._id)
    );

    if (existing) {
      existing.selectedOptionIds = ids;
      existing.savedAt = new Date();
    } else {
      attempt.responses.push({
        questionId: question._id,
        selectedOptionIds: ids
      });
    }

    await attempt.save();

    res.json({
      message: 'Response saved'
    });

  } catch (error) {
    console.error('Save response error:', error);

    res.status(500).json({
      message: error.message
    });
  }
}


// Submit attempt and calculate marks
export async function submitAttempt(req, res) {
  try {
    const attempt = await findParticipantAttempt(
      req,
      req.params.id,
      'in_progress'
    );

    if (!attempt) {
      return res.status(404).json({
        message: 'Active attempt not found or already submitted.'
      });
    }

    const quiz = await Quiz.findById(attempt.quiz);

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    let score = 0;
    let negativeMarksDeducted = 0;

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;

    const totalMarks = calculateTotalMarks(quiz);

    for (const question of quiz.questions) {
      let response = attempt.responses.find(
        r => String(r.questionId) === String(question._id)
      );

      if (!response) {
        attempt.responses.push({
          questionId: question._id,
          selectedOptionIds: []
        });

        response = attempt.responses[
          attempt.responses.length - 1
        ];
      }

      const selected = (
        response.selectedOptionIds || []
      ).map(String);

      const correctOptions = question.options
        .filter(option => option.isCorrect)
        .map(option => String(option._id));

      const isAnswered = selected.length > 0;

      const isCorrect =
        isAnswered && sameSet(selected, correctOptions);

      let marksAwarded = 0;
      let marksDeducted = 0;

      if (!isAnswered) {
        unansweredCount++;
        response.isCorrect = null;

      } else if (isCorrect) {
        correctCount++;

        marksAwarded = getCorrectMarks(quiz, question);
        score += marksAwarded;

        response.isCorrect = true;

      } else {
        incorrectCount++;

        marksDeducted = getNegativeMarks(quiz, question);
        score -= marksDeducted;
        negativeMarksDeducted += marksDeducted;

        response.isCorrect = false;
      }

      response.marksAwarded = marksAwarded;
      response.marksDeducted = marksDeducted;
    }

    attempt.score = Math.round(score * 100) / 100;
    attempt.totalMarks = totalMarks;

    attempt.negativeMarksDeducted =
      Math.round(negativeMarksDeducted * 100) / 100;

    attempt.correctCount = correctCount;
    attempt.incorrectCount = incorrectCount;
    attempt.unansweredCount = unansweredCount;

    attempt.status = 'submitted';
    attempt.submittedAt = new Date();

    await attempt.save();

    if (quiz.resultsMode === 'manual') {
      return res.json({
        message: 'Quiz submitted. Results will be available when the creator releases them.'
      });
    }

    res.json({
      message: 'Quiz submitted',
      result: await buildResult(attempt, quiz)
    });

  } catch (error) {
    console.error('Submit attempt error:', error);

    res.status(500).json({
      message: error.message
    });
  }
}


// Build result for frontend
async function buildResult(attempt, quiz) {
  let calculatedDeduction = 0;

  const review = quiz.questions.map(question => {
    const response = attempt.responses.find(
      r => String(r.questionId) === String(question._id)
    );

    const selectedIds = (
      response?.selectedOptionIds || []
    ).map(String);

    const isAnswered = selectedIds.length > 0;
    const isCorrect = response?.isCorrect === true;

    const correctMarks = getCorrectMarks(quiz, question);
    const negativeMarks = getNegativeMarks(quiz, question);

    const marksAwarded = Number(
      response?.marksAwarded ??
      (isCorrect ? correctMarks : 0)
    );

    const marksDeducted = Number(
      response?.marksDeducted ??
      (isAnswered && !isCorrect ? negativeMarks : 0)
    );

    calculatedDeduction += marksDeducted;

    return {
      questionId: question._id,
      question: question.text,

      options: question.options.map(option => ({
        id: option._id,
        text: option.text,
        isCorrect: option.isCorrect,
        selected: selectedIds.includes(String(option._id))
      })),

      explanation: question.explanation,

      isCorrect,
      selected: isAnswered,

      marks: correctMarks,
      negativeMarks,

      marksAwarded,
      marksDeducted,

      netMarks: marksAwarded - marksDeducted
    };
  });

  const totalMarks = Number(
    attempt.totalMarks ?? calculateTotalMarks(quiz)
  );

  const negativeMarksDeducted = Number(
    attempt.negativeMarksDeducted ?? calculatedDeduction
  );

  const score = Number(attempt.score || 0);

  return {
    attemptId: attempt._id,
    quizTitle: quiz.title,

    correctMarks: quiz.correctMarks ?? null,
    negativeMarks: quiz.negativeMarks ?? null,

    score,
    totalMarks,

    negativeMarksDeducted,

    percentage: totalMarks
      ? Math.round((score / totalMarks) * 100 * 100) / 100
      : 0,

    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,

    review
  };
}


// Get result
export async function getResult(req, res) {
  try {
    const attempt = await findParticipantAttempt(
      req,
      req.params.id,
      'submitted'
    );

    if (!attempt) {
      return res.status(404).json({
        message: 'Result not found or invalid session.'
      });
    }

    const quiz = await Quiz.findById(attempt.quiz);

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    if (quiz.resultsMode === 'manual') {
      return res.status(403).json({
        message: 'The creator has not released results yet'
      });
    }

    res.json({
      result: await buildResult(attempt, quiz)
    });

  } catch (error) {
    console.error('Get result error:', error);

    res.status(500).json({
      message: error.message
    });
  }
}


// Get registered participant's attempts
export async function myAttempts(req, res) {
  try {
    const attempts = await Attempt.find({
      participant: req.user._id
    })
      .populate('quiz', 'title code')
      .sort({ createdAt: -1 });

    res.json({
      attempts
    });

  } catch (error) {
    console.error('My attempts error:', error);

    res.status(500).json({
      message: error.message
    });
  }
}
