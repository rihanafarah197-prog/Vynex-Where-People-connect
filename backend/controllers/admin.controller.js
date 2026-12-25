import crypto from 'crypto';
import AccessRequest from '../models/AccessRequest.js';
import User from '../models/User.js';
import { recordAudit } from '../models/AuditLog.js';
import { sendAccessInvite } from '../utils/email.js';

export async function listAccessRequests(req, res) {
  const requests = await AccessRequest.find()
    .select('firstName lastName email team note status createdAt registeredAt invitationExpiresAt')
    .sort({ createdAt: -1 }).limit(200).lean();
  res.json({ requests });
}

export async function approveAccessRequest(req, res) {
  const request = await AccessRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ message: 'Access request not found.' });
  if (request.status === 'rejected') return res.status(409).json({ message: 'A rejected request cannot be approved. Ask the user to submit a new request.' });
  if (request.registeredAt) return res.status(409).json({ message: 'This user has already completed registration.' });

  const wasApproved = request.status === 'approved'; // true when the admin is re-sending
  const rawToken = crypto.randomBytes(32).toString('hex');
  request.status = 'approved';
  request.invitationTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  request.invitationExpiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
  await request.save();

  const clientUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
  const link = `${clientUrl}/register?token=${rawToken}`;
    try {
    await sendAccessInvite(request.email, link);
    } catch (err) {
    // Email failed: undo the approval so the admin can simply try again.
    console.error('Invitation email failed:', err.message);
    request.status = 'pending';
    request.invitationTokenHash = undefined;
    request.invitationExpiresAt = undefined;
    await request.save();
    return res.status(502).json({ message: 'The invitation email could not be sent. Check the email settings and try again.' });
  }
  const actor = await User.findById(req.auth.sub).select('firstName lastName email').lean();
  await recordAudit({
    req,
    actorName: actor ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim() || actor.email : 'Admin',
    action: wasApproved ? 'ACCESS_INVITE_RESENT' : 'ACCESS_APPROVED',
    target: `${request.firstName} ${request.lastName} · ${request.email}`,
    result: 'Success'
  });
  res.json({
    message: wasApproved
      ? 'A new invitation was sent. The previous link no longer works.'
      : 'Request approved. An account setup invitation has been sent.',
    requestId: request.id
  });
}

export async function rejectAccessRequest(req, res) {
  const request = await AccessRequest.findById(req.params.id);
  if (!request) return res.status(404).json({ message: 'Access request not found.' });
  if (request.registeredAt) return res.status(409).json({ message: 'A registered account cannot have its original request rejected.' });
  request.status = 'rejected';
  request.invitationTokenHash = undefined;
  request.invitationExpiresAt = undefined;
  await request.save();
  const actor = await User.findById(req.auth.sub).select('firstName lastName email').lean();
  await recordAudit({
    req,
    actorName: actor ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim() || actor.email : 'Admin',
    action: 'ACCESS_REJECTED',
    target: `${request.firstName} ${request.lastName} · ${request.email}`,
    result: 'Denied'
  });
  res.json({ message: 'Access request rejected.' });
}
