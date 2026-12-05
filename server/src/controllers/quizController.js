
import Quiz from '../models/Quiz.js';
import Attempt from '../models/Attempt.js';
import { makeCode, safeQuiz } from '../utils.js';

function validateQuestions(questions = []) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return 'Add at least one question';
  }

  for (const q of questions) {
    if (!q.text?.trim() || !Array.isArray(q.options) || q.options.length < 2) {
      return 'Each question needs text and at least two options';
    }

    if (q.options.some(o => !o.text?.trim())) {
      return 'All options must have text';
    }

    if (!q.options.some(o => o.isCorrect)) {
      return 'Select at least one correct answer for every question';
    }

    if (
      q.type !== 'multiple' &&
      q.options.filter(o => o.isCorrect).length !== 1
    ) {
      return 'Single-answer questions must have exactly one correct option';
    }
  }

  return null;
}

function validateMarkingScheme(correctMarks, negativeMarks) {
  if (
    correctMarks === undefined ||
    correctMarks === null ||
    correctMarks === '' ||
    !Number.isFinite(Number(correctMarks)) ||
    Number(correctMarks) <= 0
  ) {
    return 'Enter valid marks for each correct answer. Marks must be greater than zero.';
  }

  if (
    negativeMarks === undefined ||
    negativeMarks === null ||
    negativeMarks === '' ||
    !Number.isFinite(Number(negativeMarks)) ||
    Number(negativeMarks) < 0
  ) {
    return 'Enter valid negative marks. Enter 0 if there is no negative marking.';
  }

  return null;
}

export async function createQuiz(req, res) {
  try {
    const questionError = validateQuestions(req.body.questions);
    if (questionError) {
      return res.status(400).json({ message: questionError });
    }

    const markingError = validateMarkingScheme(
      req.body.correctMarks,
      req.body.negativeMarks
    );

    if (markingError) {
      return res.status(400).json({ message: markingError });
    }

    const quiz = await Quiz.create({
      ...req.body,
      correctMarks: Number(req.body.correctMarks),
      negativeMarks: Number(req.body.negativeMarks),
      creator: req.user._id,
      code: makeCode(),
      status: 'draft'
    });

    res.status(201).json({ quiz });

  } catch (error) {
    console.error('Create quiz error:', error);
    res.status(500).json({
      message: 'Failed to create quiz',
      error: error.message
    });
  }
}

export async function myQuizzes(req, res) {
  const quizzes = await Quiz.find({
    creator: req.user._id
  }).sort({ createdAt: -1 }).lean();

  res.json({
    quizzes: await Promise.all(
      quizzes.map(async q => ({
        ...q,
        participantCount: await Attempt.countDocuments({
          quiz: q._id,
          status: 'submitted'
        })
      }))
    )
  });
}


export async function getQuiz(req, res) {
  try {
    const quiz = await Quiz.findOne({
      code: String(req.params.code || '').trim().toUpperCase(),
      status: 'published'
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found or not published'
      });
    }

    if (quiz.isActive === false) {
      return res.status(403).json({
        message: 'This quiz is currently inactive.'
      });
    }

    if (req.user && req.user.role !== 'answerer') {
      return res.status(403).json({
        message: 'Only answerers can join quizzes.'
      });
    }

    if (quiz.access === 'private' && !req.user) {
      return res.status(401).json({
        message: 'Please log in to join this private quiz.'
      });
    }

    res.json({
      quiz: safeQuiz(quiz)
    });

  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch quiz.'
    });
  }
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

// Get one participant's answers and marking details

export async function quizAttemptDetails(req, res) {
  try {
    const quiz = await Quiz.findOne({
      _id: req.params.id,
      creator: req.user._id
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    const attempt = await Attempt.findOne({
      _id: req.params.attemptId,
      quiz: quiz._id
    }).populate('participant', 'name email');

    if (!attempt) {
      return res.status(404).json({
        message: 'Attempt not found'
      });
    }

    const submitted = attempt.status === 'submitted';

    const usesQuizLevelMarks =
      quiz.correctMarks !== undefined &&
      quiz.correctMarks !== null;

    let negativeMarksDeducted = 0;

    const review = quiz.questions.map((q, index) => {
      const response = attempt.responses.find(
        r => String(r.questionId) === String(q._id)
      );

      const selectedIds = (
        response?.selectedOptionIds || []
      ).map(String);

      const correctIds = q.options
        .filter(o => o.isCorrect)
        .map(o => String(o._id));

      const answered = selectedIds.length > 0;

      const isCorrect =
        answered &&
        selectedIds.length === correctIds.length &&
        selectedIds.every(id => correctIds.includes(id));

      const questionCorrectMarks = usesQuizLevelMarks
        ? quiz.correctMarks
        : q.marks;

      const questionNegativeMarks = usesQuizLevelMarks
        ? quiz.negativeMarks
        : q.negativeMarks;

      const marksAwarded = !submitted
        ? null
        : !answered
          ? 0
          : isCorrect
            ? questionCorrectMarks
            : -questionNegativeMarks;

      if (submitted && answered && !isCorrect) {
        negativeMarksDeducted += questionNegativeMarks;
      }

      return {
        questionNumber: index + 1,
        questionId: q._id,
        question: q.text,
        type: q.type,
        marks: questionCorrectMarks,
        negativeMarks: questionNegativeMarks,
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
      participant: attempt.participant
        ? {
            _id: attempt.participant._id,
            name: attempt.participant.name,
            email: attempt.participant.email,
            isGuest: false
          }
        : {
            name: attempt.guestName,
            email: attempt.guestEmail,
            isGuest: true
          },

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
      negativeMarksDeducted: submitted
        ? negativeMarksDeducted
        : null,

      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
      review
    });

  } catch (error) {
    console.error('Quiz attempt details error:', error);

    res.status(500).json({
      message: 'Failed to load participant details'
    });
  }
}


export async function publishQuiz(req, res) {
  const quiz = await Quiz.findOne({
    _id: req.params.id,
    creator: req.user._id
  });

  if (!quiz) {
    return res.status(404).json({
      message: 'Quiz not found'
    });
  }

  const questionError = validateQuestions(quiz.questions);
  if (questionError) {
    return res.status(400).json({
      message: questionError
    });
  }

  const markingError = validateMarkingScheme(
    quiz.correctMarks,
    quiz.negativeMarks
  );

  if (markingError) {
    return res.status(400).json({
      message: markingError
    });
  }

  quiz.status = 'published';
  await quiz.save();

  res.json({ quiz });
}


export async function toggleQuizActive(req, res) {
  try {
    const quiz = await Quiz.findOne({
      _id: req.params.id,
      creator: req.user._id
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    if (quiz.status !== 'published') {
      return res.status(400).json({
        message: 'Only published quizzes can be activated or deactivated.'
      });
    }

    if (typeof req.body.isActive !== 'boolean') {
      return res.status(400).json({
        message: 'Please provide a valid active status.'
      });
    }

    quiz.isActive = req.body.isActive;
    await quiz.save();

    res.json({
      message: quiz.isActive
        ? 'Quiz activated successfully'
        : 'Quiz deactivated successfully',
      quiz
    });

  } catch (error) {
    console.error('Toggle quiz active error:', error);
    res.status(500).json({
      message: 'Failed to update quiz status'
    });
  }
}



export async function updateQuiz(req, res) {
  try {
    const quiz = await Quiz.findOne({
      _id: req.params.id,
      creator: req.user._id
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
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

    // Validate and update quiz-level marking scheme
    const newCorrectMarks = req.body.correctMarks !== undefined
      ? req.body.correctMarks
      : quiz.correctMarks;

    const newNegativeMarks = req.body.negativeMarks !== undefined
      ? req.body.negativeMarks
      : quiz.negativeMarks;

    const markingError = validateMarkingScheme(
      newCorrectMarks,
      newNegativeMarks
    );

    if (markingError) {
      return res.status(400).json({
        message: markingError
      });
    }

    const submittedAttempt = await Attempt.exists({
      quiz: quiz._id,
      status: 'submitted'
    });

    const markingChanged =
      Number(newCorrectMarks) !== Number(quiz.correctMarks) ||
      Number(newNegativeMarks) !== Number(quiz.negativeMarks);

    if (submittedAttempt && markingChanged) {
      return res.status(409).json({
        message: 'The marking scheme cannot be changed because this quiz already has submitted attempts. This protects historical results.'
      });
    }

    quiz.correctMarks = Number(newCorrectMarks);
    quiz.negativeMarks = Number(newNegativeMarks);

    if (req.body.questions !== undefined) {
      // Ignore legacy per-question marks when comparing question content.
      const normalize = questions =>
        questions.map(q => ({
          text: q.text,
          type: q.type,
          explanation: q.explanation || '',
          options: (q.options || []).map(o => ({
            text: o.text,
            isCorrect: !!o.isCorrect
          }))
        }));

      const questionsChanged =
        JSON.stringify(normalize(req.body.questions)) !==
        JSON.stringify(normalize(quiz.questions));

      if (questionsChanged) {
        if (submittedAttempt) {
          return res.status(409).json({
            message: 'Question editing is disabled because this quiz already has submitted attempts. You can still edit quiz settings.'
          });
        }

        const questionError = validateQuestions(req.body.questions);

        if (questionError) {
          return res.status(400).json({
            message: questionError
          });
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
  try {
    const quiz = await Quiz.findOne({
      _id: req.params.id,
      creator: req.user._id
    });

    if (!quiz) {
      return res.status(404).json({
        message: 'Quiz not found'
      });
    }

    const attempts = await Attempt.find({
      quiz: quiz._id,
      status: 'submitted'
    })
      .populate('participant', 'name email')
      .lean();

    const avg = attempts.length
      ? attempts.reduce((sum, a) => sum + Number(a.score || 0), 0) /
        attempts.length
      : 0;

    const questions = quiz.questions.map(q => {
      let correct = 0;
      let answered = 0;

      for (const a of attempts) {
        const response = a.responses.find(
          x => String(x.questionId) === String(q._id)
        );

        if (response?.selectedOptionIds?.length) {
          answered++;

          if (response.isCorrect) {
            correct++;
          }
        }
      }

      return {
        questionId: q._id,
        text: q.text,
        answered,
        correct,
        accuracy: answered
          ? Math.round(correct / answered * 100)
          : 0
      };
    });

    res.json({
      totalParticipants: attempts.length,

      averageScore: Math.round(avg * 100) / 100,

      highestScore: Math.max(
        0,
        ...attempts.map(a => Number(a.score || 0))
      ),

      attempts: attempts.map(a => ({
        attemptId: a._id,

        participant: a.participant
          ? {
              _id: a.participant._id,
              name: a.participant.name,
              email: a.participant.email,
              isGuest: false
            }
          : {
              name: a.guestName,
              email: a.guestEmail,
              isGuest: true
            },

        score: a.score,
        totalMarks: a.totalMarks,
        submittedAt: a.submittedAt,
        status: a.status
      })),

      questions
    });

  } catch (error) {
    console.error('Quiz analytics error:', error);

    res.status(500).json({
      message: 'Failed to load quiz analytics'
    });
  }
}
