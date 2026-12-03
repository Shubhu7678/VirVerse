import mongoose from 'mongoose';

// One day's contest: its multiple-choice questions, picked at random from the bank (or written by an admin). `date` is the India (IST) date.
const questionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, maxlength: 500 },
    options: { type: [String], required: true },
    answer: { type: Number, required: true }, // index into options
    explain: { type: String, default: '', maxlength: 500 },
    topic: { type: String, default: '' }, // C, Python or JavaScript
  },
  { _id: false }
);

const contestDaySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    questions: { type: [questionSchema], default: [] },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export default mongoose.model('ContestDay', contestDaySchema);
