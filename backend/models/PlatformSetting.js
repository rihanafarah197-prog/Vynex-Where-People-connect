import mongoose from 'mongoose';

const platformSettingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    maxFileSizeMb: { type: Number, default: 25, min: 1, max: 500 },
    allowedFileTypes: {
      type: String,
      default: 'pdf, docx, xlsx, pptx, png, jpg, mp4, txt',
      trim: true,
      maxlength: 300
    },
    malwareScan: { type: Boolean, default: true },
    signedUrlExpiryMin: { type: Number, default: 15, min: 1, max: 1440 },
    editDeleteWindowMin: { type: Number, default: 15, min: 1, max: 1440 },
    warnForwardPrivate: { type: Boolean, default: true },
    atChannelOwnersOnly: { type: Boolean, default: true },
    mandatoryChannels: {
      type: String,
      default: '#announcements, #it-alerts',
      trim: true,
      maxlength: 300
    },
    meetingCapacity: { type: Number, default: 100, min: 2, max: 10000 },
    waitingRoomDefault: { type: Boolean, default: true },
    joinMutedDefault: { type: Boolean, default: false },
    screenShareMode: { type: String, enum: ['one', 'multiple'], default: 'one' },
    reconnectWindowSec: { type: Number, default: 60, min: 15, max: 600 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    collection: 'PlatformSettings',
    timestamps: true
  }
);

const PlatformSetting = mongoose.model('PlatformSetting', platformSettingSchema);

export async function getOrCreateSettings() {
  const existing = await PlatformSetting.findOne({ key: 'default' });
  if (existing) return existing;
  return PlatformSetting.findOneAndUpdate(
    { key: 'default' },
    { $setOnInsert: { key: 'default' } },
    { upsert: true, new: true }
  );
}

export default PlatformSetting;
