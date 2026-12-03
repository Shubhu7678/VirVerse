import mongoose from 'mongoose';

// One learner liking another learner's accepted solution (the Solutions tab on a question).
const solutionLikeSchema = new mongoose.Schema(
  {
    submission: { type: mongoose.Schema.Types.ObjectId, ref: 'Submission', required: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

solutionLikeSchema.index({ submission: 1, user: 1 }, { unique: true });
solutionLikeSchema.index({ task: 1, user: 1 });

export default mongoose.model('SolutionLike', solutionLikeSchema);
