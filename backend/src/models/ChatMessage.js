import mongoose from 'mongoose';

// Short-lived: the chat service trims it as people talk, and the TTL index below only catches anything abandoned.
const chatMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Copied in so a message still reads correctly if the account is renamed or deleted.
    name: { type: String, required: true, maxlength: 80 },
    avatarUrl: { type: String, default: null },
    channel: { type: String, enum: ['doubts', 'discussion', 'help', 'announcements'], default: 'discussion' },
    // Stored when sent, so the badge on a message needs no lookup.
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    // Pro badge at the time of sending.
    tier: { type: String, enum: ['free', 'pro', 'plus'], default: 'free' },
    // Empty when the message is only an image. Images are admin-only and live on Cloudinary.
    text: { type: String, default: '', maxlength: 300 },
    // One entry per person per emoji. `rev` goes up on every change, so a poll can tell that reactions moved.
    reactions: { type: [new mongoose.Schema({ emoji: String, user: mongoose.Schema.Types.ObjectId }, { _id: false })], default: [] },
    rev: { type: Number, default: 0 },
    imageUrl: { type: String, default: null },
    imagePublicId: { type: String, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

chatMessageSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

export default mongoose.model('ChatMessage', chatMessageSchema);
