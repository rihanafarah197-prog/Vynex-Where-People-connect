import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, lowercase: true, trim: true },
  team: { type: String, required: true },
  note: { type: String, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  invitationTokenHash: { type: String, select: false },
  invitationExpiresAt: { type: Date },
  registeredAt: { type: Date }
}, { timestamps: true });

schema.index({ status: 1, createdAt: -1 });
schema.index({ email: 1 });

export default mongoose.model('AccessRequest', schema);
