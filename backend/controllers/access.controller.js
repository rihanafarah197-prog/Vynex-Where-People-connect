import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import AccessRequest from '../models/AccessRequest.js';
import User from '../models/User.js';
import { sendAccessInvite } from '../utils/email.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createAccessRequest(req, res) {
  const { firstName, lastName, email, team, note = '' } = req.body;
  if (![firstName, lastName, team].every(v => typeof v === 'string' && v.trim()) ||
      !emailPattern.test(String(email || ''))) {
    return res.status(400).json({ message: 'Please complete all required fields with a valid email.' });
  }
  if (String(note).length > 1000) return res.status(400).json({ message: 'The note must be 1000 characters or fewer.' });
  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({ message: 'An account already exists for this email. Please sign in.' });
  }
  const existing = await AccessRequest.findOne({ email: normalizedEmail, status: 'pending' });
  if (existing) return res.status(409).json({ message: 'A request for this email is already pending review.' });
  await AccessRequest.create({
    firstName: firstName.trim(), lastName: lastName.trim(),
    email: normalizedEmail, team: team.trim(), note: String(note).trim()
  });
  res.status(201).json({ message: 'Your request has been submitted. Workspace admins will review it shortly.' });
}

export async function registerApprovedUser(req, res) {
  const { token, password } = req.body;
  if (typeof token !== 'string' || typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ message: 'A valid invitation and a password of at least 8 characters are required.' });
  }
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const request = await AccessRequest.findOne({
    invitationTokenHash: tokenHash,
    invitationExpiresAt: { $gt: new Date() },
    status: 'approved',
    registeredAt: { $exists: false }
  }).select('+invitationTokenHash');
  if (!request) return res.status(400).json({ message: 'This invitation is invalid, expired, or already used. Ask an admin for a new invitation.' });
  if (await User.exists({ email: request.email })) {
    return res.status(409).json({ message: 'An account already exists for this email. Please sign in.' });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    firstName: request.firstName,
    lastName: request.lastName,
    email: request.email,
    passwordHash,
    role: 'member',
    isActive: true
  });
  request.registeredAt = new Date();
  request.invitationTokenHash = undefined;
  request.invitationExpiresAt = undefined;
  await request.save();
  res.status(201).json({ message: 'Your VYNEX account is ready. Please sign in.', user: { id: user.id, email: user.email } });
}
