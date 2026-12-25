import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User.js';
import AccessRequest from '../models/AccessRequest.js';
import Meeting from '../models/Meeting.js';
import Team from '../models/Team.js';
import AuditLog, { recordAudit } from '../models/AuditLog.js';
import PlatformSetting, { getOrCreateSettings } from '../models/PlatformSetting.js';
import ApprovalRequest from '../models/ApprovalRequest.js';
import { Message, File, Task } from '../models/content.js';

async function getActorName(req) {
  const u = await User.findById(req.auth.sub).select('firstName lastName email').lean();
  if (!u) return 'Administrator';
  return `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email || 'Administrator';
}

function daysAgo(n) {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

/* ==================== A01: Admin Overview ==================== */
export async function getAdminOverview(_req, res) {
  const [
    activeEmployees,
    deactivated30d,
    pendingAccessRequests,
    openApprovals,
    liveMeetingsDocs,
    teamsDocs,
    recentLogs,
    settings,
    totalFiles,
    totalMessages,
    openTasks
  ] = await Promise.all([
    User.countDocuments({ isActive: true }),
    User.countDocuments({ isActive: false, deactivatedAt: { $gte: daysAgo(30) } }),
    AccessRequest.countDocuments({ status: 'pending' }),
    ApprovalRequest.countDocuments({ status: 'open' }),
    Meeting.find({ status: 'live' })
      .select('slug title hostName channel participants lobby recording startedAt requiresApproval')
      .sort({ startedAt: -1 })
      .limit(20)
      .lean(),
    Team.find({ archived: false })
      .select('name kind visibility owners members category')
      .lean(),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    getOrCreateSettings(),
    File.countDocuments(),
    Message.countDocuments(),
    Task.countDocuments({ done: false })
  ]);

  const ownerlessSpaces = teamsDocs.filter((t) => !t.owners || t.owners.length === 0);
  const peopleInMeetings = liveMeetingsDocs.reduce((acc, m) => acc + (m.participants?.length || 0), 0);

  const needsAttention = [
    ...ownerlessSpaces.slice(0, 4).map((t) => ({
      id: `owner-${t._id}`,
      kind: 'owner',
      title: `${t.kind === 'channel' ? t.name : `Team "${t.name}"`} has no owner`,
      detail: `${t.members?.length || 0} members · assign a new owner to keep governance active.`,
      actionLabel: 'Assign owner',
      to: '/admin/teams'
    })),
    ...(pendingAccessRequests > 0
      ? [
          {
            id: 'pending-access',
            kind: 'approval',
            title: `${pendingAccessRequests} account request${pendingAccessRequests === 1 ? '' : 's'} waiting`,
            detail: 'Review workspace access requests submitted via the sign-in portal.',
            actionLabel: 'Review',
            to: '/admin/approvals'
          }
        ]
      : []),
    ...(openApprovals > 0
      ? [
          {
            id: 'open-approvals',
            kind: 'approval',
            title: `${openApprovals} open workflow approval${openApprovals === 1 ? '' : 's'}`,
            detail: 'Monitor SLA health or nudge designated approvers.',
            actionLabel: 'View queue',
            to: '/admin/approvals'
          }
        ]
      : [])
  ];

  res.json({
    metrics: {
      activeEmployees,
      deactivated30d,
      liveMeetings: liveMeetingsDocs.length,
      peopleInMeetings,
      spacesWithoutOwner: ownerlessSpaces.length,
      pendingAccessRequests,
      openApprovals,
      totalFiles,
      totalMessages,
      openTasks
    },
    needsAttention,
    recentActivity: recentLogs,
    systemHealth: {
      dbConnected: mongoose.connection.readyState === 1,
      dbState: mongoose.connection.readyState,
      uptimeSec: Math.floor(process.uptime()),
      pid: process.pid,
      maxFileSizeMb: settings.maxFileSizeMb,
      meetingCapacity: settings.meetingCapacity,
      waitingRoomDefault: settings.waitingRoomDefault,
      screenShareMode: settings.screenShareMode,
      malwareScan: settings.malwareScan
    }
  });
}

/* ==================== A02 & A03: Employees & Deactivation ==================== */
export async function listEmployees(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 12), 100);
  const search = String(req.query.search || '').trim();
  const department = String(req.query.department || '').trim();
  const roleFilter = String(req.query.role || '').trim();
  const statusFilter = String(req.query.status || '').trim();

  const filter = {};
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { employeeId: rx }, { jobTitle: rx }];
  }
  if (department && department !== 'all') filter.department = department;
  if (roleFilter === 'admin') filter.role = 'admin';
  else if (roleFilter === 'member') filter.role = 'member';
  else if (roleFilter && roleFilter !== 'all') filter.roles = roleFilter;

  if (statusFilter === 'active') filter.isActive = true;
  else if (statusFilter === 'deactivated') filter.isActive = false;

  const [employees, total, activeCount, deactivatedCount, pendingRequests, deptValues] =
    await Promise.all([
      User.find(filter)
        .select('firstName lastName email role roles employeeId department jobTitle location isActive lastActiveAt deactivatedAt deactivationReason createdAt')
        .sort({ isActive: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
      AccessRequest.countDocuments({ status: 'pending' }),
      User.distinct('department')
    ]);

  // Enrich with owned teams/channels count
  const ids = employees.map((e) => e._id);
  const ownedAgg = await Team.aggregate([
    { $match: { owners: { $in: ids }, archived: false } },
    { $unwind: '$owners' },
    { $match: { owners: { $in: ids } } },
    { $group: { _id: '$owners', count: { $sum: 1 } } }
  ]);
  const ownedMap = new Map(ownedAgg.map((r) => [String(r._id), r.count]));

  res.json({
    employees: employees.map((e) => ({
      ...e,
      ownedSpacesCount: ownedMap.get(String(e._id)) || 0
    })),
    pagination: {
      page,
      limit,
      total,
      pages: Math.max(1, Math.ceil(total / limit))
    },
    counts: {
      active: activeCount,
      deactivated: deactivatedCount,
      departments: deptValues.filter(Boolean).length,
      accountRequests: pendingRequests
    },
    departments: deptValues.filter(Boolean).sort()
  });
}

export async function createEmployee(req, res) {
  const firstName = String(req.body?.firstName || '').trim();
  const lastName = String(req.body?.lastName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const department = String(req.body?.department || 'General').trim() || 'General';
  const jobTitle = String(req.body?.jobTitle || '').trim();
  const location = String(req.body?.location || '').trim();
  const role = req.body?.role === 'admin' ? 'admin' : 'member';
  const employeeId =
    String(req.body?.employeeId || '').trim() ||
    `V-${Math.floor(1000 + Math.random() * 8999)}`;

  if (!firstName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ message: 'Valid first name and work email are required.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: 'Temporary password must be at least 8 characters.' });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ message: 'An employee account already uses that email.' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const roles = role === 'admin' ? ['employee', 'admin'] : ['employee'];
  const created = await User.create({
    firstName,
    lastName,
    email,
    passwordHash,
    role,
    roles,
    employeeId,
    department,
    jobTitle,
    location,
    isActive: true
  });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'ACCOUNT_CREATED',
    target: `${firstName} ${lastName}`.trim() + ` · ${employeeId}`,
    result: 'Success',
    changes: [`+ email: ${email}`, `+ role: ${role}`, `+ department: ${department}`]
  });

  const safe = created.toObject();
  delete safe.passwordHash;
  res.status(201).json({ employee: safe, message: 'Employee account created.' });
}

export async function getDeactivationPreview(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid employee id.' });

  const [user, ownedSpaces, activeMeetings] = await Promise.all([
    User.findById(id).select('firstName lastName email employeeId department role isActive').lean(),
    Team.find({ owners: id, archived: false }).select('name kind members visibility').lean(),
    Meeting.find({ status: 'live', 'participants.userId': id }).select('slug title').lean()
  ]);

  if (!user) return res.status(404).json({ message: 'Employee not found.' });
  res.json({ user, ownedSpaces, activeMeetings });
}

export async function deactivateEmployee(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid employee id.' });

  const reason = String(req.body?.reason || '').trim().slice(0, 300) || 'Admin deactivation';
  const newOwnerId = req.body?.newOwnerId && mongoose.isValidObjectId(req.body.newOwnerId)
    ? req.body.newOwnerId
    : null;

  const user = await User.findById(id).select('firstName lastName email employeeId role isActive');
  if (!user) return res.status(404).json({ message: 'Employee not found.' });
  if (String(user._id) === String(req.auth.sub)) {
    return res.status(409).json({ message: 'You cannot deactivate your own account.' });
  }
  if (user.role === 'admin' && user.isActive) {
    const otherAdmins = await User.countDocuments({
      _id: { $ne: user._id },
      role: 'admin',
      isActive: true
    });
    if (otherAdmins === 0) {
      return res.status(409).json({ message: 'At least one active admin must remain.' });
    }
  }

  const targetLabel = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const steps = [];

  // 1. Revoke reset tokens / sessions
  const revokedRes = await mongoose.models.PasswordResetToken?.deleteMany({ user: id });
  steps.push({ label: 'Sessions and reset tokens revoked', detail: `${revokedRes?.deletedCount || 0} tokens cleared`, done: true });

  // 2. Remove from live meetings & lobby
  const liveRes = await Meeting.updateMany(
    { $or: [{ 'participants.userId': id }, { 'lobby.userId': id }] },
    { $pull: { participants: { userId: id }, lobby: { userId: id } } }
  );
  steps.push({ label: 'Removed from live meetings', detail: `${liveRes.modifiedCount || 0} meeting(s) updated`, done: true });

  // 3. Reassign ownership or flag ownerless spaces
  const ownedSpaces = await Team.find({ owners: id });
  let reassignedCount = 0;
  for (const space of ownedSpaces) {
    space.owners = space.owners.filter((o) => String(o) !== String(id));
    space.previousOwnerName = targetLabel;
    if (newOwnerId && String(newOwnerId) !== String(id)) {
      if (!space.owners.some((o) => String(o) === String(newOwnerId))) {
        space.owners.push(newOwnerId);
      }
      reassignedCount++;
    }
    await space.save();
  }
  steps.push({
    label: newOwnerId ? 'Spaces reassigned to new owner' : 'Owned spaces flagged for owner reassignment',
    detail: `${ownedSpaces.length} space(s) processed`,
    done: true
  });

  // 4. Mark employee deactivated
  user.isActive = false;
  user.deactivatedAt = new Date();
  user.deactivationReason = reason;
  await user.save();
  steps.push({ label: 'Hidden from directory and sign-in blocked', detail: 'Effective immediately', done: true });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'ACCOUNT_DEACTIVATED',
    target: `${targetLabel}${user.employeeId ? ` · ${user.employeeId}` : ''}`,
    result: 'Success',
    reason,
    changes: [
      '- status: active',
      '+ status: deactivated',
      `+ live_meetings_removed: ${liveRes.modifiedCount || 0}`,
      `+ spaces_reassigned: ${reassignedCount}`
    ]
  });

  res.json({
    message: `${targetLabel} has been deactivated.`,
    steps
  });
}

export async function reactivateEmployee(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid employee id.' });

  const user = await User.findByIdAndUpdate(
    id,
    { $set: { isActive: true, deactivatedAt: null, deactivationReason: '' } },
    { new: true }
  ).select('firstName lastName email employeeId isActive role department');

  if (!user) return res.status(404).json({ message: 'Employee not found.' });

  const actorName = await getActorName(req);
  const targetLabel = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  await recordAudit({
    req,
    actorName,
    action: 'ACCOUNT_REACTIVATED',
    target: targetLabel,
    result: 'Success',
    changes: ['- status: deactivated', '+ status: active']
  });

  res.json({ message: `${targetLabel} reactivated.`, employee: user });
}

export async function bulkUpdateEmployees(req, res) {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.isValidObjectId(id)) : [];
  if (!ids.length) return res.status(400).json({ message: 'Select at least one employee.' });

  const updates = {};
  if (req.body?.department) updates.department = String(req.body.department).trim().slice(0, 80);
  if (req.body?.role && ['member', 'admin'].includes(req.body.role)) updates.role = req.body.role;
  if (!Object.keys(updates).length) return res.status(400).json({ message: 'No bulk changes provided.' });

  const result = await User.updateMany({ _id: { $in: ids } }, { $set: updates });
  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'BULK_EMPLOYEE_UPDATE',
    target: `${result.modifiedCount || 0} employee(s)`,
    result: 'Success',
    changes: Object.entries(updates).map(([k, v]) => `+ ${k}: ${v}`)
  });

  res.json({ message: `Updated ${result.modifiedCount || 0} employee(s).` });
}

/* ==================== A04: Roles & Permissions ==================== */
export async function getRolesMatrix(_req, res) {
  const elevatedHolders = await User.find({
    $or: [
      { role: 'admin' },
      { roles: { $in: ['admin', 'manager', 'hr', 'team_owner', 'channel_owner', 'it_security'] } }
    ]
  })
    .select('firstName lastName email role roles department isActive createdAt')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const capabilities = [
    { group: 'MESSAGING & FILES', name: 'Send messages, join meetings, share files', values: ['Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes'] },
    { group: 'MESSAGING & FILES', name: 'Create group chats', values: ['Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes'] },
    { group: 'TEAMS & CHANNELS', name: 'Create team', values: ['Policy', 'Policy', 'Yes', '—', 'Yes', '—'] },
    { group: 'TEAMS & CHANNELS', name: 'Create public / private channel', values: ['Policy', 'Own team', 'Own team', '—', 'Yes', '—'] },
    { group: 'TEAMS & CHANNELS', name: 'Add / remove channel members', values: ['—', 'Own space', 'Own space', '—', 'Yes', '—'] },
    { group: 'TEAMS & CHANNELS', name: 'Read private channels & chats', values: ['Members', 'Members', 'Members', 'Members', 'No', 'No'] },
    { group: 'WORK & APPROVALS', name: 'Assign tasks and approve requests', values: ['Self', 'Own space', 'Yes', 'HR only', 'Yes', '—'] },
    { group: 'ADMINISTRATION', name: 'Create, edit, deactivate accounts', values: ['—', '—', '—', 'Request', 'Yes', 'Identity'] },
    { group: 'ADMINISTRATION', name: 'Assign roles and permissions', values: ['—', '—', '—', '—', 'Yes', '—'] },
    { group: 'ADMINISTRATION', name: 'Read audit logs', values: ['—', '—', '—', '—', 'Yes', 'Yes'] },
    { group: 'ADMINISTRATION', name: 'Configure SSO, retention, security policy', values: ['—', '—', '—', '—', '—', 'Yes'] }
  ];

  res.json({
    columns: ['Employee', 'Channel / team owner', 'Manager', 'HR', 'Admin', 'IT / Security'],
    capabilities,
    elevatedHolders
  });
}

/* ==================== A05: Teams & Channels ==================== */
export async function listTeams(req, res) {
  const search = String(req.query.search || '').trim();
  const kind = String(req.query.kind || '').trim();
  const visibility = String(req.query.visibility || '').trim();
  const status = String(req.query.status || '').trim();

  const filter = {};
  if (search) filter.name = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (kind && kind !== 'all') filter.kind = kind;
  if (visibility && visibility !== 'all') filter.visibility = visibility;
  if (status === 'archived') filter.archived = true;
  else if (status === 'active') filter.archived = false;
  else if (status === 'ownerless') {
    filter.archived = false;
    filter.owners = { $size: 0 };
  }

  const [items, totalTeams, totalChannels, archivedCount, ownerlessCount] = await Promise.all([
    Team.find(filter)
      .populate('owners', 'firstName lastName email isActive')
      .sort({ archived: 1, createdAt: -1 })
      .limit(200)
      .lean(),
    Team.countDocuments({ kind: 'team', archived: false }),
    Team.countDocuments({ kind: 'channel', archived: false }),
    Team.countDocuments({ archived: true }),
    Team.countDocuments({ archived: false, owners: { $size: 0 } })
  ]);

  res.json({
    items,
    stats: {
      teams: totalTeams,
      channels: totalChannels,
      archived: archivedCount,
      withoutOwner: ownerlessCount
    }
  });
}

export async function createTeam(req, res) {
  let name = String(req.body?.name || '').trim();
  const kind = req.body?.kind === 'channel' ? 'channel' : 'team';
  const visibility = req.body?.visibility === 'private' ? 'private' : 'public';
  const category = ['department', 'project', 'mandatory', 'general'].includes(req.body?.category)
    ? req.body.category
    : 'project';
  const mandatory = Boolean(req.body?.mandatory);
  const description = String(req.body?.description || '').trim().slice(0, 300);

  if (!name) return res.status(400).json({ message: 'Name is required.' });
  if (kind === 'channel' && !name.startsWith('#')) {
    name = `#${name.toLowerCase().replace(/\s+/g, '-')}`;
  }

  const owners = [];
  if (req.body?.ownerId && mongoose.isValidObjectId(req.body.ownerId)) {
    owners.push(req.body.ownerId);
  } else {
    owners.push(req.auth.sub);
  }

  const item = await Team.create({
    name,
    kind,
    category,
    visibility,
    mandatory,
    description,
    owners,
    members: owners,
    createdBy: req.auth.sub
  });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: kind === 'channel' ? 'CHANNEL_CREATED' : 'TEAM_CREATED',
    target: name,
    result: 'Success',
    changes: [`+ visibility: ${visibility}`, `+ mandatory: ${mandatory}`]
  });

  const populated = await Team.findById(item._id)
    .populate('owners', 'firstName lastName email isActive')
    .lean();
  res.status(201).json({ item: populated, message: `${kind === 'channel' ? 'Channel' : 'Team'} created.` });
}

export async function updateTeam(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id.' });

  const team = await Team.findById(id);
  if (!team) return res.status(404).json({ message: 'Team or channel not found.' });

  const changes = [];
  let action = 'SPACE_UPDATED';

  if (req.body?.newOwnerId && mongoose.isValidObjectId(req.body.newOwnerId)) {
    if (!team.owners.some((o) => String(o) === String(req.body.newOwnerId))) {
      team.owners.push(req.body.newOwnerId);
    }
    if (!team.members.some((m) => String(m) === String(req.body.newOwnerId))) {
      team.members.push(req.body.newOwnerId);
    }
    action = 'OWNER_REASSIGNED';
    changes.push(`+ owner_id: ${req.body.newOwnerId}`);
  }
  if (req.body?.visibility && ['public', 'private'].includes(req.body.visibility) && req.body.visibility !== team.visibility) {
    changes.push(`- visibility: ${team.visibility}`, `+ visibility: ${req.body.visibility}`);
    team.visibility = req.body.visibility;
    action = 'VISIBILITY_CHANGED';
  }
  if (typeof req.body?.archived === 'boolean' && req.body.archived !== team.archived) {
    team.archived = req.body.archived;
    action = req.body.archived ? 'SPACE_ARCHIVED' : 'SPACE_RESTORED';
    changes.push(`+ archived: ${req.body.archived}`);
  }
  if (typeof req.body?.mandatory === 'boolean') {
    team.mandatory = req.body.mandatory;
  }

  await team.save();
  const actorName = await getActorName(req);
  await recordAudit({ req, actorName, action, target: team.name, result: 'Success', changes });

  const populated = await Team.findById(id)
    .populate('owners', 'firstName lastName email isActive')
    .lean();
  res.json({ item: populated, message: 'Updated successfully.' });
}

export async function deleteTeam(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id.' });

  const team = await Team.findByIdAndDelete(id);
  if (!team) return res.status(404).json({ message: 'Team or channel not found.' });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'SPACE_DELETED',
    target: team.name,
    result: 'Success'
  });

  res.json({ message: `Deleted ${team.name}.` });
}

/* ==================== A06: Admin Meetings ==================== */
export async function listAdminMeetings(_req, res) {
  const [meetings, settings] = await Promise.all([
    Meeting.find()
      .select(
        'slug title channel hostId hostName status requiresApproval recording scheduledFor startedAt endedAt maxParticipants participants lobby invitedUsers createdAt'
      )
      .sort({ status: 1, startedAt: -1, createdAt: -1 })
      .limit(100)
      .lean(),
    getOrCreateSettings()
  ]);

  const live = meetings.filter((m) => m.status === 'live');
  const peopleInMeetings = live.reduce((acc, m) => acc + (m.participants?.length || 0), 0);
  const largestMeeting = live.reduce((max, m) => Math.max(max, m.participants?.length || 0), 0);
  const totalRaisedHands = live.reduce(
    (acc, m) => acc + (m.participants || []).filter((p) => p.handRaised).length,
    0
  );

  res.json({
    meetings: meetings.map((m) => ({
      slug: m.slug,
      title: m.title,
      channel: m.channel,
      hostId: String(m.hostId),
      hostName: m.hostName,
      status: m.status,
      requiresApproval: Boolean(m.requiresApproval),
      recording: Boolean(m.recording),
      startedAt: m.startedAt,
      scheduledFor: m.scheduledFor,
      maxParticipants: m.maxParticipants || settings.meetingCapacity,
      participantCount: m.participants?.length || 0,
      invitedCount: m.invitedUsers?.length || 0,
      waitingCount: (m.lobby || []).filter((l) => l.status === 'pending').length,
      raisedHandsCount: (m.participants || []).filter((p) => p.handRaised).length,
      participants: (m.participants || []).map((p) => ({
        userId: String(p.userId),
        name: p.name,
        initials: p.initials,
        role: p.role,
        handRaised: p.handRaised
      }))
    })),
    stats: {
      liveMeetings: live.length,
      peopleInMeetings,
      largestMeeting,
      capacity: settings.meetingCapacity,
      totalRaisedHands
    },
    policy: {
      meetingCapacity: settings.meetingCapacity,
      waitingRoomDefault: settings.waitingRoomDefault,
      joinMutedDefault: settings.joinMutedDefault,
      screenShareMode: settings.screenShareMode,
      reconnectWindowSec: settings.reconnectWindowSec
    }
  });
}

export async function updateMeetingPolicy(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const changes = [];
  let action = 'MEETING_POLICY_UPDATED';

  if (typeof req.body?.requiresApproval === 'boolean') {
    changes.push(`+ requiresApproval: ${req.body.requiresApproval}`);
    meeting.requiresApproval = req.body.requiresApproval;
    action = req.body.requiresApproval ? 'MEETING_LOCKED' : 'MEETING_UNLOCKED';
  }
  if (req.body?.newHostId && mongoose.isValidObjectId(req.body.newHostId)) {
    const newHost = await User.findById(req.body.newHostId).select('firstName lastName email').lean();
    if (!newHost) return res.status(404).json({ message: 'New host user not found.' });
    const oldHostName = meeting.hostName;
    meeting.hostId = newHost._id;
    meeting.hostName = `${newHost.firstName || ''} ${newHost.lastName || ''}`.trim() || newHost.email;
    meeting.participants.forEach((p) => {
      p.role = String(p.userId) === String(newHost._id) ? 'Host' : '';
    });
    changes.push(`- host: ${oldHostName}`, `+ host: ${meeting.hostName}`);
    action = 'HOST_TRANSFERRED';
  }

  await meeting.save();
  const actorName = await getActorName(req);
  await recordAudit({ req, actorName, action, target: meeting.title, result: 'Success', changes });

  res.json({ message: 'Meeting updated.', meeting });
}

export async function adminEndMeeting(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  meeting.status = 'ended';
  meeting.endedAt = new Date();
  meeting.recording = false;
  meeting.participants = [];
  meeting.lobby = [];
  await meeting.save();

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'MEETING_ENDED_BY_ADMIN',
    target: meeting.title,
    result: 'Success'
  });

  res.json({ message: `Ended "${meeting.title}" for everyone.` });
}

/* ==================== A07: Audit Log ==================== */
export async function listAuditLogs(req, res) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 20), 100);
  const search = String(req.query.search || '').trim();
  const resultFilter = String(req.query.result || '').trim();
  const actionFilter = String(req.query.action || '').trim();

  const filter = {};
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ actorName: rx }, { target: rx }, { action: rx }, { reason: rx }];
  }
  if (resultFilter && resultFilter !== 'all') filter.result = resultFilter;
  if (actionFilter && actionFilter !== 'all') filter.action = actionFilter;

  const [logs, total, failedCount, deniedCount, adminCount, distinctActions] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
    AuditLog.countDocuments({ result: 'Failed' }),
    AuditLog.countDocuments({ result: 'Denied' }),
    AuditLog.countDocuments({ actorRole: 'admin' }),
    AuditLog.distinct('action')
  ]);

  res.json({
    logs,
    pagination: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) },
    stats: {
      total,
      failed: failedCount,
      denied: deniedCount,
      adminActions: adminCount
    },
    actions: distinctActions.sort()
  });
}

export async function exportAuditLogsCsv(_req, res) {
  const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(1000).lean();
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = 'Time,Actor,Role,Action,Target,Result,IP,Hash,Reason';
  const rows = logs.map((l) =>
    [
      new Date(l.createdAt).toISOString(),
      l.actorName,
      l.actorRole,
      l.action,
      l.target,
      l.result,
      l.sourceIp,
      l.entryHash,
      l.reason
    ]
      .map(escape)
      .join(',')
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="vynex-audit-log.csv"');
  res.send([header, ...rows].join('\n'));
}

/* ==================== A08: Approvals ==================== */
export async function listApprovals(_req, res) {
  const [accessRequests, workflowApprovals] = await Promise.all([
    AccessRequest.find()
      .select('firstName lastName email team note status createdAt registeredAt invitationExpiresAt')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
    ApprovalRequest.find().sort({ createdAt: -1 }).limit(200).lean()
  ]);

  const openAccess = accessRequests.filter((r) => r.status === 'pending').length;
  const openWorkflow = workflowApprovals.filter((r) => r.status === 'open').length;
  const approved30d =
    accessRequests.filter((r) => r.status === 'approved' && new Date(r.createdAt) >= daysAgo(30)).length +
    workflowApprovals.filter((r) => r.status === 'approved' && new Date(r.decidedAt || r.createdAt) >= daysAgo(30)).length;
  const rejected30d =
    accessRequests.filter((r) => r.status === 'rejected' && new Date(r.createdAt) >= daysAgo(30)).length +
    workflowApprovals.filter((r) => r.status === 'rejected' && new Date(r.decidedAt || r.createdAt) >= daysAgo(30)).length;

  const overSla = workflowApprovals.filter((r) => {
    if (r.status !== 'open') return false;
    const ageHours = (Date.now() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60);
    return ageHours > (r.slaHours || 24);
  }).length;

  res.json({
    accessRequests,
    workflowApprovals,
    stats: {
      open: openAccess + openWorkflow,
      waitingOnAdmin: openAccess,
      overSla,
      approved30d,
      rejected30d
    },
    routingRules: [
      { id: 'r1', label: 'New account', target: 'Admin, after request', sla: '24 h SLA' },
      { id: 'r2', label: 'Private channel access', target: 'Channel owner', sla: '24 h SLA' },
      { id: 'r3', label: 'Remote / VPN exception', target: 'Employee’s manager', sla: '24 h SLA' },
      { id: 'r4', label: 'Equipment request', target: 'Manager, then IT', sla: '48 h SLA' }
    ]
  });
}

export async function createApproval(req, res) {
  const title = String(req.body?.title || '').trim();
  const requesterName = String(req.body?.requesterName || '').trim() || (await getActorName(req));
  const approverName = String(req.body?.approverName || 'Admin').trim();
  const kind = ['private-channel', 'role-change', 'remote-access', 'equipment', 'other'].includes(req.body?.kind)
    ? req.body.kind
    : 'other';
  const slaHours = Math.min(Math.max(Number(req.body?.slaHours) || 24, 1), 720);

  if (!title) return res.status(400).json({ message: 'Approval title is required.' });

  const code = `${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const doc = await ApprovalRequest.create({
    code,
    kind,
    title,
    detail: String(req.body?.detail || '').trim().slice(0, 300),
    requesterName,
    requesterId: req.auth.sub,
    approverName,
    slaHours
  });

  res.status(201).json({ approval: doc, message: 'Approval request created.' });
}

export async function nudgeApproval(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id.' });

  const doc = await ApprovalRequest.findByIdAndUpdate(
    id,
    { $set: { nudgedAt: new Date() } },
    { new: true }
  );
  if (!doc) return res.status(404).json({ message: 'Approval not found.' });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'APPROVAL_NUDGED',
    target: `${doc.title} (${doc.code})`,
    result: 'Success'
  });

  res.json({ approval: doc, message: `Sent reminder to ${doc.approverName}.` });
}

export async function decideApproval(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return res.status(400).json({ message: 'Invalid id.' });

  const status = req.body?.status === 'rejected' ? 'rejected' : 'approved';
  const comment = String(req.body?.comment || '').trim().slice(0, 400);

  const doc = await ApprovalRequest.findByIdAndUpdate(
    id,
    { $set: { status, comment, decidedAt: new Date(), decidedBy: req.auth.sub } },
    { new: true }
  );
  if (!doc) return res.status(404).json({ message: 'Approval not found.' });

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: status === 'approved' ? 'APPROVAL_APPROVED' : 'APPROVAL_REJECTED',
    target: `${doc.title} (${doc.code})`,
    result: 'Success',
    reason: comment
  });

  res.json({ approval: doc, message: `Request ${status}.` });
}

/* ==================== A09: Platform Settings ==================== */
export async function getSettings(_req, res) {
  const settings = await getOrCreateSettings();
  res.json({ settings });
}

export async function updateSettings(req, res) {
  const settings = await getOrCreateSettings();
  const allowedKeys = [
    'maxFileSizeMb',
    'allowedFileTypes',
    'malwareScan',
    'signedUrlExpiryMin',
    'editDeleteWindowMin',
    'warnForwardPrivate',
    'atChannelOwnersOnly',
    'mandatoryChannels',
    'meetingCapacity',
    'waitingRoomDefault',
    'joinMutedDefault',
    'screenShareMode',
    'reconnectWindowSec'
  ];

  const changes = [];
  for (const key of allowedKeys) {
    if (req.body?.[key] === undefined) continue;
    const prev = settings[key];
    const next = req.body[key];
    if (String(prev) !== String(next)) {
      changes.push(`- ${key}: ${prev}`, `+ ${key}: ${next}`);
      settings[key] = next;
    }
  }

  if (!changes.length) {
    return res.json({ settings, message: 'No changes to save.' });
  }

  settings.updatedBy = req.auth.sub;
  await settings.save();

  const actorName = await getActorName(req);
  await recordAudit({
    req,
    actorName,
    action: 'SETTING_CHANGED',
    target: 'Platform settings',
    result: 'Success',
    changes
  });

  res.json({ settings, message: 'Platform settings saved and logged to audit trail.' });
}
