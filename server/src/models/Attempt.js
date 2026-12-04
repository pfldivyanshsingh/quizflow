
import mongoose from 'mongoose';

const responseSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true
  },

  selectedOptionIds: [{
    type: mongoose.Schema.Types.ObjectId
  }],

  isCorrect: {
    type: Boolean,
    default: null
  },

  marksAwarded: {
    type: Number,
    default: 0
  },

  marksDeducted: {
    type: Number,
    default: 0
  },

  savedAt: {
    type: Date,
    default: Date.now
  }

}, { _id: false });


const attemptSchema = new mongoose.Schema({
  quiz: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Quiz',
    required: true,
    index: true
  },

  participant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },

  responses: {
    type: [responseSchema],
    default: []
  },

  startedAt: {
    type: Date,
    default: Date.now
  },

  submittedAt: {
    type: Date,
    default: null
  },

  status: {
    type: String,
    enum: ['in_progress', 'submitted'],
    default: 'in_progress'
  },

  score: {
    type: Number,
    default: null
  },

  totalMarks: {
    type: Number,
    default: 0
  },

  negativeMarksDeducted: {
    type: Number,
    default: 0
  },

  correctCount: {
    type: Number,
    default: 0
  },

  incorrectCount: {
    type: Number,
    default: 0
  },

  unansweredCount: {
    type: Number,
    default: 0
  }

}, { timestamps: true });


attemptSchema.index({
  quiz: 1,
  participant: 1,
  status: 1
});

export default mongoose.model('Attempt', attemptSchema);
