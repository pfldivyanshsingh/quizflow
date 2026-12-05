
import mongoose from 'mongoose';

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  isCorrect: { type: Boolean, default: false }
}, { _id: true });

const questionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  type: { type: String, enum: ['single', 'multiple', 'true_false'], default: 'single' },
  options: { type: [optionSchema], validate: v => v.length >= 2 },
  explanation: { type: String, default: '' },

  // Legacy fields: retained for existing quizzes and attempts
  marks: { type: Number, default: 1, min: 0 },
  negativeMarks: { type: Number, default: 0, min: 0 }

}, { _id: true });

const quizSchema = new mongoose.Schema({
  creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  code: { type: String, required: true, unique: true, index: true },

  durationMinutes: { type: Number, default: 30, min: 1 },
  access: { type: String, enum: ['public', 'private'], default: 'public' },
  maxAttempts: { type: Number, default: 1, min: 1 },
  resultsMode: { type: String, enum: ['immediate', 'manual'], default: 'immediate' },

  // Quiz-level marking scheme
  correctMarks: { type: Number, min: 0.01 },
  negativeMarks: { type: Number, min: 0 },

  status: { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  isActive: {type: Boolean,default: true},

  questions: { type: [questionSchema], default: [] }

}, { timestamps: true });

export default mongoose.model('Quiz', quizSchema);
