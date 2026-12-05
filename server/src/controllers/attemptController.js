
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

// Get marks for a question.
// New quizzes use quiz-level marks.
// Older quizzes fall back to question-level marks.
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

  // Legacy quizzes
  return quiz.questions.reduce(
    (sum, question) => sum + Number(question.marks || 0),
    0
  );
}


// Start or resume an attempt

export async function startAttempt(req, res) {
  try {
    const quiz = await Quiz.findOne({
      code: req.body.code,
      status: 'published'
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    if (quiz.access === 'private') {
      return res.status(403).json({
        message: 'This quiz is private; invitation support is not enabled in this MVP'
      });
    }

    // Check for an existing attempt first.
    // Participants can resume an attempt even if the quiz is inactive.
    let attempt = await Attempt.findOne({
      quiz: quiz._id,
      participant: req.user._id,
      status: 'in_progress'
    });

    if (!attempt) {
      // Prevent new attempts on inactive quizzes
      if (quiz.isActive === false) {
        return res.status(403).json({
          message: 'This quiz is currently inactive.'
        });
      }

      // Only submitted attempts count towards the limit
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

      const totalMarks = calculateTotalMarks(quiz);

      attempt = await Attempt.create({
        quiz: quiz._id,
        participant: req.user._id,
        totalMarks
      });
    }

    res.json({
      attempt,
      quiz: safeQuiz(quiz)
    });

  } catch (error) {
    res.status(500).json({
      message: error.message
    });
  }
}



// Save an answer
export async function saveResponse(req, res) {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      participant: req.user._id,
      status: 'in_progress'
    });

    if (!attempt) {
      return res.status(404).json({
        message: 'Active attempt not found'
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

    const question = quiz.questions.id(req.params.questionId);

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

    // Single-answer questions cannot have multiple selections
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
    res.status(500).json({
      message: error.message
    });
  }
}


// Submit attempt and calculate marks
export async function submitAttempt(req, res) {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      participant: req.user._id,
      status: 'in_progress'
    });

    if (!attempt) {
      return res.status(404).json({
        message: 'Active attempt not found or already submitted'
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

      // Create a response for unanswered questions too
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

    // Store the final result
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

    // Use saved marks first to preserve submitted results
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
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      participant: req.user._id,
      status: 'submitted'
    });

    if (!attempt) {
      return res.status(404).json({
        message: 'Result not found'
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
    res.status(500).json({
      message: error.message
    });
  }
}


// Get participant's attempts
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
    res.status(500).json({
      message: error.message
    });
  }
}
