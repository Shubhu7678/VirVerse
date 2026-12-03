import mongoose from 'mongoose';

// One learner's run through a day's contest. Questions are served one at a time: `servedIndex` and `servedAt`
// say which question is on screen and when it appeared, so the one-minute timer is kept by the server.
const answerSchema = new mongoose.Schema(
  {
    choice: { type: Number, default: null }, // null: time ran out
    correct: { type: Boolean, default: false },
    ms: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
  },
  { _id: false }
);

const contestEntrySchema = new mongoose.Schema(
  {
    date: { type: String, required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    startedAt: { type: Date, required: true },
    startFactor: { type: Number, required: true },
    servedIndex: { type: Number, default: -1 },
    servedAt: { type: Date, default: null },
    answers: { type: [answerSchema], default: [] },
    points: { type: Number, default: 0 },
    totalMs: { type: Number, default: 0 },
    finishedAt: { type: Date, default: null },
    // One tenth of `points`, added to the learner's main points once, when the run is settled.
    bonus: { type: Number, default: 0 },
    bonusAt: { type: Date, default: null },
  },
  { timestamps: true }
);

contestEntrySchema.index({ date: 1, user: 1 }, { unique: true });
contestEntrySchema.index({ date: 1, points: -1 });
contestEntrySchema.index({ user: 1, bonusAt: 1 });

export default mongoose.model('ContestEntry', contestEntrySchema);
