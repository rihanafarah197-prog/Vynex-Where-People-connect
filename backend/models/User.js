
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  firstName: { type: String, trim: true, maxlength: 80 },
  lastName: { type: String, trim: true, maxlength: 80 },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true, 
    trim: true
  },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['member', 'admin'], default: 'member' },
  roles: {
    type: [String],
    enum: ['employee', 'channel_owner', 'team_owner', 'manager', 'hr', 'admin', 'it_security'],
    default: ['employee']
  },
  employeeId: { type: String, trim: true, maxlength: 32, default: '' },
  department: { type: String, trim: true, maxlength: 80, default: 'General' },
  jobTitle: { type: String, trim: true, maxlength: 80, default: '' },
  location: { type: String, trim: true, maxlength: 80, default: '' },
  isActive: { type: Boolean, default: true },
  lastActiveAt: { type: Date, default: Date.now },
  deactivatedAt: { type: Date, default: null },
  deactivationReason: { type: String, trim: true, maxlength: 300, default: '' }
}, {
  collection: 'Users',
  timestamps: true
});

userSchema.index({ isActive: 1, role: 1 });
userSchema.index({ department: 1, isActive: 1 });

const User = mongoose.model('User', userSchema);

export default User;
