import crypto from 'node:crypto';
import mongoose from 'mongoose';

export const MAX_CHAT_MESSAGES = 500;
export const MAX_NOTES = 200;
export const TONES = ['rose', 'blue', 'green', 'purple', 'amber'];

const participantSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    role: { type: String, default: '', trim: true, maxlength: 40 },
    tone: { type: String, default: 'blue', trim: true },
    micOn: { type: Boolean, default: true },
    cameraOn: { type: Boolean, default: true },
    screenSharing: { type: Boolean, default: false },
    handRaised: { type: Boolean, default: false },
    handRaisedAt: { type: Date, default: null },
    doubtText: { type: String, default: '', trim: true, maxlength: 200 },
    mediaPermission: {
      type: String,
      enum: ['granted', 'audio-only', 'video-only', 'denied', 'skipped'],
      default: 'skipped'
    },
    joinedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const lobbyEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    tone: { type: String, default: 'blue', trim: true },
    micOn: { type: Boolean, default: true },
    cameraOn: { type: Boolean, default: true },
    mediaPermission: {
      type: String,
      enum: ['granted', 'audio-only', 'video-only', 'denied', 'skipped'],
      default: 'skipped'
    },
    status: { type: String, enum: ['pending', 'denied'], default: 'pending' },
    requestedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const invitedUserSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, default: '', trim: true, lowercase: true, maxlength: 160 },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    tone: { type: String, default: 'blue', trim: true },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    invitedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const noteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    type: { type: String, required: true, trim: true, maxlength: 60 },
    text: { type: String, required: true, trim: true, maxlength: 300 },
    isAction: { type: Boolean, default: false },
    synced: { type: Boolean, default: false },
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    authorName: { type: String, default: '', trim: true, maxlength: 80 },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const chatMessageSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    author: { type: String, required: true, trim: true, maxlength: 100 },
    initials: { type: String, required: true, trim: true, maxlength: 4 },
    tone: { type: String, default: 'blue', trim: true },
    time: { type: String, required: true, trim: true, maxlength: 10 },
    hasDoubt: { type: Boolean, default: false },
    text: { type: String, required: true, trim: true, maxlength: 600 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const meetingSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    channel: { type: String, default: '#general', trim: true, maxlength: 60 },
    hostId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    hostName: { type: String, required: true, trim: true, maxlength: 100 },
    status: {
      type: String,
      enum: ['live', 'scheduled', 'ended'],
      default: 'live'
    },
    requiresApproval: { type: Boolean, default: true },
    recording: { type: Boolean, default: false },
    scheduledFor: { type: Date, default: Date.now },
    startedAt: { type: Date, default: null },
    endedAt: { type: Date, default: null },
    maxParticipants: { type: Number, default: 500, min: 2, max: 10000 },
    captionSpeaker: { type: String, default: '', trim: true, maxlength: 80 },
    captionText: { type: String, default: '', trim: true, maxlength: 300 },
    participants: { type: [participantSchema], default: [] },
    lobby: { type: [lobbyEntrySchema], default: [] },
    invitedUsers: { type: [invitedUserSchema], default: [] },
    notes: { type: [noteSchema], default: [] },
    chat: { type: [chatMessageSchema], default: [] }
  },
  {
    collection: 'Meetings',
    timestamps: true
  }
);

// Indexes tuned for high-concurrency load-balanced reads & writes
meetingSchema.index({ status: 1, scheduledFor: 1, createdAt: -1 });
meetingSchema.index({ hostId: 1, status: 1 });
meetingSchema.index({ 'participants.userId': 1 });
meetingSchema.index({ 'lobby.userId': 1 });
meetingSchema.index({ 'invitedUsers.userId': 1 });

export function createMeetingSlug(title = 'meeting') {
  const base = String(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || 'meeting';
  return `${base}-${crypto.randomBytes(3).toString('hex')}`;
}

export function pickTone(seed = '') {
  const str = String(seed);
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return TONES[hash % TONES.length];
}

const Meeting = mongoose.model('Meeting', meetingSchema);

export default Meeting;
