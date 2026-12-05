import crypto from 'node:crypto';
export const makeCode = () => crypto.randomBytes(4).toString('hex').toUpperCase();

export const safeQuiz = quiz => ({
  _id: quiz._id,
  title: quiz.title,
  description: quiz.description,
  code: quiz.code,
  access: quiz.access,
  durationMinutes: quiz.durationMinutes,
  correctMarks: quiz.correctMarks,
  negativeMarks: quiz.negativeMarks,
  resultsMode: quiz.resultsMode,
  questions: quiz.questions.map(q => ({
    _id: q._id,
    text: q.text,
    type: q.type,
    marks: q.marks,
    negativeMarks: q.negativeMarks,
    options: q.options.map(o => ({
      _id: o._id,
      text: o.text
    }))
  }))
});

