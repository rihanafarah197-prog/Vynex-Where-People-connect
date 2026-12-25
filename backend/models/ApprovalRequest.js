import mongoose from 'mongoose';

const approvalRequestSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, trim: true, maxlength: 24 },
    kind: {
      type: String,
      enum: ['private-channel', 'role-change', 'remote-access', 'equipment', 'other'],
      default: 'other'
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    detail: { type: String, default: '', trim: true, maxlength: 300 },
    requesterName: { type: String, required: true, trim: true, maxlength: 100 },
    requesterId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    approverName: { type: String, required: true, trim: true, maxlength: 100 },
    slaHours: { type: Number, default: 24, min: 1, max: 720 },
    status: { type: String, enum: ['open', 'approved', 'rejected'], default: 'open' },
    comment: { type: String, default: '', trim: true, maxlength: 400 },
    nudgedAt: { type: Date, default: null },
    decidedAt: { type: Date, default: null },
    decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  },
  {
    collection: 'ApprovalRequests',
    timestamps: true
  }
);

approvalRequestSchema.index({ status: 1, createdAt: -1 });

const ApprovalRequest = mongoose.model('ApprovalRequest', approvalRequestSchema);
export default ApprovalRequest;
