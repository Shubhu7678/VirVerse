import mongoose from 'mongoose';

// One row per student per Quiz Zone question. Created on the first answer.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    language: { type: String, required: true, enum: ['c', 'javascript', 'python'] },
    questionId: { type: String, required: true, maxlength: 60 },
    correct: { type: Boolean, default: false },
    attempts: { type: Number, default: 0, min: 0 },
    // Looked at the answer without solving it. Never pays points.
    revealed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

schema.index({ user: 1, language: 1, questionId: 1 }, { unique: true });

export default mongoose.model('PracticeProgress', schema);
