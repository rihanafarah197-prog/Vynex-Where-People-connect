import crypto from 'node:crypto';
import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    actorName: { type: String, required: true, trim: true, maxlength: 120 },
    actorRole: { type: String, default: 'system', trim: true, maxlength: 40 },
    action: { type: String, required: true, trim: true, maxlength: 80 },
    target: { type: String, required: true, trim: true, maxlength: 200 },
    result: {
      type: String,
      enum: ['Success', 'Denied', 'Failed', 'Pending', 'In progress', 'Flagged'],
      default: 'Success'
    },
    reason: { type: String, default: '', trim: true, maxlength: 300 },
    sourceIp: { type: String, default: '', trim: true, maxlength: 64 },
    requestId: { type: String, default: '', trim: true, maxlength: 128 },
    changes: { type: [String], default: [] },
    prevHash: { type: String, default: '' },
    entryHash: { type: String, default: '' }
  },
  {
    collection: 'AuditLogs',
    timestamps: true
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ result: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });

const AuditLog = mongoose.model('AuditLog', auditLogSchema);

export async function recordAudit({
  req = null,
  actorId = null,
  actorName = 'System',
  actorRole = 'system',
  action,
  target,
  result = 'Success',
  reason = '',
  changes = []
}) {
  try {
    const resolvedActorId = actorId || req?.auth?.sub || null;
    const resolvedRole = req?.auth?.role || actorRole;
    const sourceIp = req?.ip || req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() || '';
    const requestId = req?.id || '';

    const last = await AuditLog.findOne().sort({ createdAt: -1 }).select('entryHash').lean();
    const prevHash = last?.entryHash || '0'.repeat(16);
    const payload = `${prevHash}|${action}|${target}|${result}|${actorName}|${Date.now()}`;
    const entryHash = crypto.createHash('sha256').update(payload).digest('hex').slice(0, 16);

    return await AuditLog.create({
      actorId: resolvedActorId,
      actorName,
      actorRole: resolvedRole,
      action,
      target,
      result,
      reason,
      sourceIp,
      requestId,
      changes: Array.isArray(changes) ? changes.slice(0, 12) : [],
      prevHash,
      entryHash
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
    return null;
  }
}

export default AuditLog;
