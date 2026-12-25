import mongoose from 'mongoose';
import User from '../models/User.js';
import { recordAudit } from '../models/AuditLog.js';

export async function listUsers(req, res) {
  const users = await User.find()
    .select('firstName lastName email role roles department jobTitle location isActive createdAt')
    .sort({ createdAt: -1 }).limit(500).lean();
  res.json({ users });
}

export async function updateUser(req, res) {
  const { id } = req.params;
  const { role, isActive, firstName, lastName, email, department, jobTitle, location, roles } = req.body;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid user id.' });
  const details = {};
  for (const [key, value] of Object.entries({ firstName, lastName, email })) {
    if (value === undefined) continue;
    if (typeof value !== 'string' || value.length > 200) return res.status(400).json({ message: 'Invalid details.' });
    details[key] = value.trim();
  }
  if (details.firstName === '') return res.status(400).json({ message: 'First name is required.' });
  if (details.email !== undefined) {
    details.email = details.email.toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email)) return res.status(400).json({ message: 'Enter a valid email.' });
    if (await User.exists({ email: details.email, _id: { $ne: id } })) return res.status(409).json({ message: 'Another account already uses that email.' });
  }

  if (role === undefined && isActive === undefined && roles === undefined && !Object.keys(details).length && department === undefined && jobTitle === undefined && location === undefined) return res.status(400).json({ message: 'Nothing to change.' });
  if (role !== undefined && !['member', 'admin'].includes(role)) return res.status(400).json({ message: 'Role must be member or admin.' });
  if (isActive !== undefined && typeof isActive !== 'boolean') return res.status(400).json({ message: 'isActive must be true or false.' });

  const user = await User.findById(id).select('role isActive');
  if (!user) return res.status(404).json({ message: 'User not found.' });

  // Rule 1: you cannot lock yourself out.
  const isSelf = String(user._id) === String(req.auth.sub);
  const reducesOwnAccess = (role !== undefined && role !== user.role) || isActive === false;
  if (isSelf && reducesOwnAccess) {
    return res.status(409).json({ message: 'You cannot change your own role or deactivate yourself. Ask another admin.' });
  }

  // Rule 2: the workspace must always keep at least one active admin.
  const removesAnAdmin = user.role === 'admin' && user.isActive &&
    ((role !== undefined && role !== 'admin') || isActive === false);
  if (removesAnAdmin) {
    const otherAdmins = await User.countDocuments({ _id: { $ne: user._id }, role: 'admin', isActive: true });
    if (otherAdmins === 0) {
      return res.status(409).json({ message: 'There must always be at least one active admin.' });
    }
  }

  const changes = { ...details };
  if (role !== undefined) changes.role = role;
  if (isActive !== undefined) changes.isActive = isActive;
  if (department !== undefined) changes.department = String(department).trim().slice(0, 80);
  if (jobTitle !== undefined) changes.jobTitle = String(jobTitle).trim().slice(0, 80);
  if (location !== undefined) changes.location = String(location).trim().slice(0, 80);
  if (Array.isArray(roles)) {
    const valid = ['employee', 'channel_owner', 'team_owner', 'manager', 'hr', 'admin', 'it_security'];
    changes.roles = [...new Set(roles.filter((r) => valid.includes(r)))];
  }
  const updated = await User.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true })
    .select('firstName lastName email role roles department jobTitle location isActive createdAt');

  // old reset links went to the old address
  if (details.email) await mongoose.models.PasswordResetToken?.deleteMany({ user: id });

  const actor = await User.findById(req.auth.sub).select('firstName lastName email').lean();
  await recordAudit({
    req,
    actorName: actor ? `${actor.firstName || ''} ${actor.lastName || ''}`.trim() || actor.email : 'Admin',
    action: role !== undefined || roles !== undefined ? 'ROLE_CHANGED' : 'USER_UPDATED',
    target: `${updated.firstName || ''} ${updated.lastName || ''}`.trim() || updated.email,
    result: 'Success',
    changes: Object.entries(changes).map(([k, v]) => `+ ${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
  });

  res.json({ message: 'User updated.', user: updated });
}