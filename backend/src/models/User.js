import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { tierOf } from '../services/learningAccess.js';

// Only brand-new learners who have not solved anything: older accounts and admins are never interrupted.
const NEW_ACCOUNT_MS = 14 * 24 * 60 * 60 * 1000;
function needsOnboarding(user) {
  if (user.isDemo || user.platformRole || user.onboarding?.done) return false;
  const created = user.createdAt ? new Date(user.createdAt).getTime() : Date.now();
  return (user.points ?? 0) === 0 && Date.now() - created < NEW_ACCOUNT_MS;
}

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, minlength: 8, select: false },
    // Google account id (the token's `sub`). Set when the student signs in with Google; never reused for another account.
    googleId: { type: String, default: undefined, unique: true, sparse: true },
    // Set only by the create-superadmin script; never by any API.
    platformRole: { type: String, enum: ['super_admin', null], default: null },
    // Languages the admin has fully unlocked for this student. The first 10 questions of every language are always free.
    unlockedLanguages: { type: [{ type: String, enum: ['c', 'javascript', 'python'] }], default: [] },
    // Languages where the student has Pro: the first 50 questions open, and a Pro badge shows. Set by an admin.
    proLanguages: { type: [{ type: String, enum: ['c', 'javascript', 'python'] }], default: [] },
    // Disabled accounts cannot sign in. Data is kept, so an admin can enable the account again.
    disabled: { type: Boolean, default: false },
    passwordResetHash: { type: String, default: null, select: false },
    passwordResetExpiresAt: { type: Date, default: null, select: false },
    // Sessions issued before this moment stop working (set when the password is reset).
    passwordChangedAt: { type: Date, default: null },
    // The unguessable token in the student's shareable profile link. Absent while sharing is off.
    shareSlug: { type: String, default: undefined, unique: true, sparse: true },
    // The short first-run questions (language and daily goal). `done` is also set when they skip.
    onboarding: {
      type: new mongoose.Schema({ done: Boolean, language: String, dailyGoal: Number, completedAt: Date }, { _id: false }),
      default: undefined,
    },
    // Streak reminder emails: on by default, turned off in Settings or with the unsubscribe link in the email.
    streakReminders: { type: Boolean, default: true },
    lastStreakReminderAt: { type: Date, default: null },
    // Refreshed at most once a minute while the student is using the app.
    lastActiveAt: { type: Date, default: null },
    // The page they were last on, so others can see what they are learning ("Solving “Sum of an array”").
    activity: {
      type: new mongoose.Schema({ path: String, at: Date }, { _id: false }),
      default: undefined,
    },
    // Set by an admin; the student can read the chat but not post until this moment passes.
    chatMutedUntil: { type: Date, default: null },
    // Settings the person has chosen. A missing palette means the plain light or dark theme.
    preferences: {
      palette: {
        type: new mongoose.Schema({ id: String, bg: String, text: String, accent: String }, { _id: false }),
        default: null,
      },
    },
    // Profile photos live on Cloudinary. A person can upload three in total, ever (`avatarUploadCount` never goes
    // down), and can switch between the ones they have. `avatarUrl` is the one showing now, or null for initials.
    avatars: { type: [new mongoose.Schema({ publicId: String, url: String }, { _id: false })], default: [] },
    avatarUrl: { type: String, default: null },
    avatarUploadCount: { type: Number, default: 0 },
    isDemo: { type: Boolean, default: false },
    demoExpiresAt: { type: Date, default: null },
    points: { type: Number, default: 0, min: 0 },
    // The part of `points` that came from the daily contest (one tenth of each contest score).
    contestPoints: { type: Number, default: 0, min: 0 },
    level: { type: Number, default: 1, min: 1 },
    completedTaskIds: { type: [mongoose.Schema.Types.ObjectId], default: [], select: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeObject = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    platformRole: this.platformRole ?? null,
    isAdmin: this.platformRole === 'super_admin',
    unlockedLanguages: this.unlockedLanguages ?? [],
    proLanguages: this.proLanguages ?? [],
    shareSlug: this.shareSlug ?? null,
    streakReminders: this.streakReminders !== false,
    needsOnboarding: needsOnboarding(this),
    onboarding: this.onboarding?.done ? { language: this.onboarding.language ?? null, dailyGoal: this.onboarding.dailyGoal ?? null } : null,
    tier: tierOf(this),
    points: this.points ?? 0,
    contestPoints: this.contestPoints ?? 0,
    level: this.level ?? 1,
    isDemo: this.isDemo,
    demoExpiresAt: this.isDemo ? this.demoExpiresAt : null,
    avatarUrl: this.avatarUrl ?? null,
    avatars: (this.avatars ?? []).map((a) => ({ id: a.publicId, url: a.url })),
    avatarUploadsLeft: Math.max(0, 3 - (this.avatarUploadCount ?? 0)),
    preferences: { palette: this.preferences?.palette ? { id: this.preferences.palette.id, bg: this.preferences.palette.bg, text: this.preferences.palette.text, accent: this.preferences.palette.accent } : null },
    createdAt: this.createdAt,
  };
};

userSchema.index({ lastActiveAt: -1 });

userSchema.index(
  { demoExpiresAt: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { isDemo: true } },
);

export default mongoose.model('User', userSchema);
