import mongoose from 'mongoose';
import Meeting, {
  MAX_CHAT_MESSAGES,
  MAX_NOTES,
  createMeetingSlug,
  pickTone
} from '../models/Meeting.js';
import { Message, Task } from '../models/content.js';
import User from '../models/User.js';

function getDisplayName(user) {
  if (!user) return 'Team member';
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Team member';
}

function getInitials(user) {
  if (user?.lastName) {
    return `${user.firstName?.[0] || 'V'}${user.lastName[0]}`.toUpperCase();
  }
  return (user?.firstName || user?.email || 'VX').slice(0, 2).toUpperCase();
}

function formatClock(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function isHostOrAdmin(meeting, req) {
  return String(meeting.hostId) === String(req.auth.sub) || req.auth.role === 'admin';
}

function normalizeChannel(channel = '#general') {
  const cleaned = String(channel || '#general')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9#-]/g, '');
  if (!cleaned) return '#general';
  return cleaned.startsWith('#') ? cleaned.slice(0, 60) : `#${cleaned}`.slice(0, 60);
}

export function serializeMeetingSummary(meeting, viewerId = '') {
  const obj = typeof meeting.toObject === 'function' ? meeting.toObject() : meeting;
  const participants = obj.participants || [];
  const lobby = obj.lobby || [];
  const invitedUsers = obj.invitedUsers || [];
  const raisedHands = participants.filter((p) => p.handRaised);
  const viewerIdStr = String(viewerId || '');
  const isParticipant = Boolean(viewerIdStr && participants.some((p) => String(p.userId) === viewerIdStr));
  const isInvited = Boolean(viewerIdStr && invitedUsers.some((i) => String(i.userId) === viewerIdStr));
  const lobbyEntry = viewerIdStr ? lobby.find((l) => String(l.userId) === viewerIdStr) : null;

  let accessState = 'not-joined';
  if (isParticipant) accessState = 'admitted';
  else if (lobbyEntry?.status === 'pending') accessState = 'pending';
  else if (lobbyEntry?.status === 'denied') accessState = 'denied';

  return {
    slug: obj.slug,
    title: obj.title,
    description: obj.description || '',
    channel: obj.channel,
    hostId: String(obj.hostId),
    hostName: obj.hostName,
    status: obj.status,
    live: obj.status === 'live',
    requiresApproval: Boolean(obj.requiresApproval),
    recording: Boolean(obj.recording),
    scheduledFor: obj.scheduledFor,
    startedAt: obj.startedAt,
    endedAt: obj.endedAt,
    maxParticipants: obj.maxParticipants || 500,
    participantCount: participants.length,
    invitedCount: invitedUsers.length,
    isInvited,
    waitingCount: lobby.filter((l) => l.status === 'pending').length,
    raisedHandsCount: raisedHands.length,
    raisedHandNames: raisedHands.map((p) => p.name),
    isHost: Boolean(viewerIdStr && String(obj.hostId) === viewerIdStr),
    accessState
  };
}

export function serializeMeetingFull(meeting, req) {
  const obj = typeof meeting.toObject === 'function' ? meeting.toObject() : meeting;
  const viewerId = String(req.auth.sub);
  const summary = serializeMeetingSummary(obj, viewerId);
  const canManage = isHostOrAdmin(obj, req);
  const canSeeRoom = summary.accessState === 'admitted';

  if (!canSeeRoom) {
    return {
      ...summary,
      participants: [],
      invitedUsers: canManage
        ? (obj.invitedUsers || []).map((i) => ({ ...i, userId: String(i.userId) }))
        : [],
      lobby: canManage ? (obj.lobby || []).filter((l) => l.status === 'pending') : [],
      notes: [],
      chat: [],
      captionSpeaker: '',
      captionText: ''
    };
  }

  const participants = (obj.participants || []).map((p) => ({
    ...p,
    id: String(p.userId),
    userId: String(p.userId),
    isSelf: String(p.userId) === viewerId
  }));

  return {
    ...summary,
    captionSpeaker: obj.captionSpeaker || '',
    captionText: obj.captionText || '',
    participants,
    invitedUsers: (obj.invitedUsers || []).map((i) => ({ ...i, userId: String(i.userId) })),
    lobby: canManage
      ? (obj.lobby || [])
          .filter((l) => l.status === 'pending')
          .map((l) => ({ ...l, userId: String(l.userId) }))
      : [],
    notes: (obj.notes || []).slice(-MAX_NOTES),
    chat: (obj.chat || []).slice(-100)
  };
}

export async function listMemberDirectory(req, res) {
  const search = String(req.query.search || '').trim();
  const filter = { isActive: true };
  if (search) {
    const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ firstName: rx }, { lastName: rx }, { email: rx }, { department: rx }];
  }

  const users = await User.find(filter)
    .select('firstName lastName email department jobTitle role')
    .sort({ firstName: 1, lastName: 1 })
    .limit(50)
    .lean();

  res.json({
    members: users.map((u) => ({
      id: String(u._id),
      userId: String(u._id),
      name: getDisplayName(u),
      email: u.email,
      department: u.department || 'General',
      jobTitle: u.jobTitle || '',
      initials: getInitials(u),
      tone: pickTone(u._id),
      isSelf: String(u._id) === String(req.auth.sub)
    }))
  });
}

export async function listMeetings(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const includeEnded = req.query.includeEnded === 'true';
  const filter = includeEnded ? {} : { status: { $in: ['live', 'scheduled'] } };

  const meetings = await Meeting.find(filter)
    .select(
      'slug title description channel hostId hostName status requiresApproval recording scheduledFor startedAt endedAt maxParticipants participants lobby invitedUsers createdAt'
    )
    .sort({ status: 1, scheduledFor: 1, createdAt: -1 })
    .limit(limit)
    .lean();

  res.json({
    meetings: meetings.map((m) => serializeMeetingSummary(m, req.auth.sub))
  });
}

export async function createMeeting(req, res) {
  const title = String(req.body?.title || '').trim();
  if (!title || title.length > 120) {
    return res.status(400).json({ message: 'Enter a meeting title between 1 and 120 characters.' });
  }

  const user = await User.findById(req.auth.sub).select('firstName lastName email').lean();
  if (!user) return res.status(404).json({ message: 'User not found.' });

  const description = String(req.body?.description || '').trim().slice(0, 300);
  const channel = normalizeChannel(req.body?.channel);
  const isScheduled = req.body?.status === 'scheduled';
  const requiresApproval = req.body?.requiresApproval !== false;
  const maxParticipants = Math.min(Math.max(Number(req.body?.maxParticipants) || 500, 2), 10000);

  let scheduledFor = new Date();
  if (isScheduled && req.body?.scheduledFor) {
    const parsed = new Date(req.body.scheduledFor);
    if (!Number.isNaN(parsed.getTime())) scheduledFor = parsed;
  }

  // Optional manually invited members at creation time
  const rawInviteIds = Array.isArray(req.body?.invitedUserIds)
    ? [...new Set(req.body.invitedUserIds.filter((id) => mongoose.isValidObjectId(id) && String(id) !== String(req.auth.sub)))]
    : [];
  let invitedUsers = [];
  if (rawInviteIds.length) {
    const invitees = await User.find({ _id: { $in: rawInviteIds }, isActive: true })
      .select('firstName lastName email')
      .lean();
    invitedUsers = invitees.map((u) => ({
      userId: u._id,
      name: getDisplayName(u),
      email: u.email,
      initials: getInitials(u),
      tone: pickTone(u._id),
      invitedBy: req.auth.sub,
      invitedAt: new Date()
    }));
  }

  const meeting = await Meeting.create({
    slug: createMeetingSlug(title),
    title,
    description,
    channel,
    hostId: req.auth.sub,
    hostName: getDisplayName(user),
    status: isScheduled ? 'scheduled' : 'live',
    requiresApproval,
    recording: false,
    scheduledFor,
    startedAt: isScheduled ? null : new Date(),
    maxParticipants,
    participants: [],
    lobby: [],
    invitedUsers,
    notes: [],
    chat: []
  });

  res.status(201).json({ meeting: serializeMeetingFull(meeting, req) });
}

export async function addMeetingInvites(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const viewerId = String(req.auth.sub);
  const isInRoom = meeting.participants.some((p) => String(p.userId) === viewerId);
  if (!isHostOrAdmin(meeting, req) && !isInRoom) {
    return res.status(403).json({ message: 'Only the host, admin, or participants can invite members.' });
  }

  const userIds = Array.isArray(req.body?.userIds)
    ? req.body.userIds.filter((id) => mongoose.isValidObjectId(id))
    : [];
  const email = String(req.body?.email || '').trim().toLowerCase();

  let candidates = [];
  if (userIds.length) {
    candidates = await User.find({ _id: { $in: userIds }, isActive: true })
      .select('firstName lastName email')
      .lean();
  } else if (email) {
    const found = await User.findOne({ email, isActive: true })
      .select('firstName lastName email')
      .lean();
    if (!found) {
      return res.status(404).json({ message: 'No active workspace member found with that email.' });
    }
    candidates = [found];
  } else {
    return res.status(400).json({ message: 'Select at least one member or enter an email.' });
  }

  const existingIds = new Set((meeting.invitedUsers || []).map((i) => String(i.userId)));
  let addedCount = 0;

  for (const u of candidates) {
    const uid = String(u._id);
    if (uid === String(meeting.hostId) || existingIds.has(uid)) continue;
    meeting.invitedUsers.push({
      userId: u._id,
      name: getDisplayName(u),
      email: u.email,
      initials: getInitials(u),
      tone: pickTone(u._id),
      invitedBy: req.auth.sub,
      invitedAt: new Date()
    });
    existingIds.add(uid);
    addedCount++;
  }

  if (addedCount > 0) await meeting.save();

  res.status(addedCount > 0 ? 201 : 200).json({
    meeting: serializeMeetingFull(meeting, req),
    addedCount,
    message:
      addedCount > 0
        ? `Invited ${addedCount} member${addedCount === 1 ? '' : 's'} to "${meeting.title}".`
        : 'Selected member(s) are already invited.'
  });
}

export async function removeMeetingInvite(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const targetUserId = String(req.params.userId || '').trim();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
  if (!isHostOrAdmin(meeting, req)) {
    return res.status(403).json({ message: 'Only the host or admin can remove invites.' });
  }

  meeting.invitedUsers = (meeting.invitedUsers || []).filter(
    (i) => String(i.userId) !== targetUserId
  );
  await meeting.save();

  res.json({
    meeting: serializeMeetingFull(meeting, req),
    message: 'Invite removed.'
  });
}

export async function getMeeting(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug }).lean();
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  res.json({ meeting: serializeMeetingFull(meeting, req) });
}

export async function requestJoinMeeting(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const [meeting, user] = await Promise.all([
    Meeting.findOne({ slug }),
    User.findById(req.auth.sub).select('firstName lastName email role').lean()
  ]);
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
  if (!user) return res.status(404).json({ message: 'User not found.' });

  if (meeting.status === 'ended') {
    return res.status(409).json({ message: 'This meeting has already ended.' });
  }

  const viewerId = String(req.auth.sub);
  const micOn = Boolean(req.body?.micOn);
  const cameraOn = Boolean(req.body?.cameraOn);
  const allowedMedia = ['granted', 'audio-only', 'video-only', 'denied', 'skipped'];
  const mediaPermission = allowedMedia.includes(req.body?.mediaPermission)
    ? req.body.mediaPermission
    : 'skipped';

  const canBypassLobby = isHostOrAdmin(meeting, req) || !meeting.requiresApproval;

  if (meeting.status === 'scheduled' && isHostOrAdmin(meeting, req)) {
    meeting.status = 'live';
    meeting.startedAt = meeting.startedAt || new Date();
  }

  if (canBypassLobby) {
    const existingIdx = meeting.participants.findIndex((p) => String(p.userId) === viewerId);
    if (existingIdx === -1 && meeting.participants.length >= meeting.maxParticipants) {
      return res.status(429).json({ message: 'This meeting has reached capacity.' });
    }

    const participantDoc = {
      userId: req.auth.sub,
      name: getDisplayName(user),
      initials: getInitials(user),
      role: String(meeting.hostId) === viewerId ? 'Host' : '',
      tone: pickTone(viewerId),
      micOn,
      cameraOn,
      screenSharing: false,
      handRaised: false,
      handRaisedAt: null,
      doubtText: '',
      mediaPermission,
      joinedAt: new Date()
    };

    if (existingIdx >= 0) {
      meeting.participants[existingIdx] = {
        ...meeting.participants[existingIdx].toObject(),
        ...participantDoc
      };
    } else {
      meeting.participants.push(participantDoc);
    }
    meeting.lobby = meeting.lobby.filter((l) => String(l.userId) !== viewerId);
    await meeting.save();

    return res.json({
      accessState: 'admitted',
      meeting: serializeMeetingFull(meeting, req)
    });
  }

  // Non-host joining a meeting that requires host approval -> enter lobby
  meeting.lobby = meeting.lobby.filter((l) => String(l.userId) !== viewerId);
  meeting.lobby.push({
    userId: req.auth.sub,
    name: getDisplayName(user),
    initials: getInitials(user),
    tone: pickTone(viewerId),
    micOn,
    cameraOn,
    mediaPermission,
    status: 'pending',
    requestedAt: new Date()
  });
  await meeting.save();

  res.status(202).json({
    accessState: 'pending',
    meeting: serializeMeetingFull(meeting, req)
  });
}

export async function decideLobbyEntry(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const targetUserId = String(req.body?.userId || '').trim();
  const decision = req.body?.decision === 'deny' ? 'deny' : 'admit';

  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
  if (!isHostOrAdmin(meeting, req)) {
    return res.status(403).json({ message: 'Only the host or workspace admin can admit participants.' });
  }

  const entry = meeting.lobby.find((l) => String(l.userId) === targetUserId);
  if (!entry) return res.status(404).json({ message: 'Join request not found.' });

  if (decision === 'deny') {
    entry.status = 'denied';
    await meeting.save();
    return res.json({ meeting: serializeMeetingFull(meeting, req), message: `Denied ${entry.name}.` });
  }

  if (meeting.participants.length >= meeting.maxParticipants) {
    return res.status(429).json({ message: 'Meeting is at maximum capacity.' });
  }

  const alreadyIn = meeting.participants.some((p) => String(p.userId) === targetUserId);
  if (!alreadyIn) {
    meeting.participants.push({
      userId: entry.userId,
      name: entry.name,
      initials: entry.initials,
      role: String(meeting.hostId) === targetUserId ? 'Host' : '',
      tone: entry.tone || pickTone(targetUserId),
      micOn: entry.micOn,
      cameraOn: entry.cameraOn,
      screenSharing: false,
      handRaised: false,
      handRaisedAt: null,
      doubtText: '',
      mediaPermission: entry.mediaPermission || 'skipped',
      joinedAt: new Date()
    });
  }
  meeting.lobby = meeting.lobby.filter((l) => String(l.userId) !== targetUserId);
  await meeting.save();

  res.json({ meeting: serializeMeetingFull(meeting, req), message: `Admitted ${entry.name}.` });
}

export async function leaveMeeting(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const viewerId = String(req.auth.sub);

  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  meeting.participants = meeting.participants.filter((p) => String(p.userId) !== viewerId);
  meeting.lobby = meeting.lobby.filter((l) => String(l.userId) !== viewerId);
  await meeting.save();

  res.json({ meeting: serializeMeetingSummary(meeting, viewerId) });
}

export async function endMeeting(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
  if (!isHostOrAdmin(meeting, req)) {
    return res.status(403).json({ message: 'Only the host or workspace admin can end this meeting.' });
  }

  meeting.status = 'ended';
  meeting.endedAt = new Date();
  meeting.recording = false;
  meeting.participants = [];
  meeting.lobby = [];
  await meeting.save();

  res.json({ meeting: serializeMeetingSummary(meeting, req.auth.sub) });
}

export async function updateMyMedia(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const viewerId = String(req.auth.sub);
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const participant = meeting.participants.find((p) => String(p.userId) === viewerId);
  if (!participant) return res.status(403).json({ message: 'Join the meeting before updating media.' });

  if (typeof req.body?.micOn === 'boolean') participant.micOn = req.body.micOn;
  if (typeof req.body?.cameraOn === 'boolean') participant.cameraOn = req.body.cameraOn;
  if (typeof req.body?.screenSharing === 'boolean') participant.screenSharing = req.body.screenSharing;

  await meeting.save();
  res.json({ meeting: serializeMeetingFull(meeting, req) });
}

export async function updateRecording(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const viewerId = String(req.auth.sub);
  const isInRoom = meeting.participants.some((p) => String(p.userId) === viewerId);
  if (!isInRoom && !isHostOrAdmin(meeting, req)) {
    return res.status(403).json({ message: 'You must be inside the meeting to control recording.' });
  }

  meeting.recording = typeof req.body?.recording === 'boolean' ? req.body.recording : !meeting.recording;
  await meeting.save();
  res.json({ meeting: serializeMeetingFull(meeting, req) });
}

export async function toggleParticipantHand(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const participantId = String(req.params.participantId || '').trim();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const viewerId = String(req.auth.sub);
  const targetId = participantId === 'me' || participantId === 'you' ? viewerId : participantId;
  const participant = meeting.participants.find((p) => String(p.userId) === targetId);
  if (!participant) return res.status(404).json({ message: 'Participant not found in meeting.' });

  // Only yourself or host/admin can lower/raise a participant's hand
  if (targetId !== viewerId && !isHostOrAdmin(meeting, req)) {
    return res.status(403).json({ message: 'Only the host can lower another participant’s hand.' });
  }

  const next =
    typeof req.body?.handRaised === 'boolean' ? req.body.handRaised : !participant.handRaised;
  participant.handRaised = next;
  participant.handRaisedAt = next ? new Date() : null;
  participant.doubtText = next ? String(req.body?.doubtText || '').trim().slice(0, 200) : '';

  await meeting.save();
  res.json({ meeting: serializeMeetingFull(meeting, req) });
}

export async function addMeetingNote(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 300) {
    return res.status(400).json({ message: 'Write a note between 1 and 300 characters.' });
  }

  const [meeting, user] = await Promise.all([
    Meeting.findOne({ slug }),
    User.findById(req.auth.sub).select('firstName lastName email').lean()
  ]);
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const isInRoom = meeting.participants.some((p) => String(p.userId) === String(req.auth.sub));
  if (!isInRoom) return res.status(403).json({ message: 'Join the meeting before adding notes.' });

  const isActionPrefix = /^(action|todo|task)\b/i.test(text);
  const isDecisionPrefix = /^decision\b/i.test(text);
  const isQuestionPrefix = /^(question|doubt|open|\?)/i.test(text) || text.endsWith('?');
  const firstName = (user?.firstName || 'NOTE').toUpperCase();

  const note = {
    id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: isActionPrefix
      ? `ACTION · ${firstName}`
      : isDecisionPrefix
      ? 'DECISION'
      : isQuestionPrefix
      ? 'OPEN QUESTION'
      : `NOTE · ${firstName}`,
    text,
    isAction: isActionPrefix || !isDecisionPrefix,
    synced: false,
    author: req.auth.sub,
    authorName: getDisplayName(user),
    createdAt: new Date()
  };

  meeting.notes.push(note);
  if (meeting.notes.length > MAX_NOTES) {
    meeting.notes = meeting.notes.slice(-MAX_NOTES);
  }
  await meeting.save();
  res.status(201).json({ meeting: serializeMeetingFull(meeting, req), note });
}

export async function turnActionsIntoTasks(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const meeting = await Meeting.findOne({ slug });
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const isInRoom = meeting.participants.some((p) => String(p.userId) === String(req.auth.sub));
  if (!isInRoom) return res.status(403).json({ message: 'Join the meeting before creating tasks.' });

  const unsyncedActions = meeting.notes.filter((n) => n.isAction && !n.synced);
  const targets = unsyncedActions.length
    ? unsyncedActions
    : meeting.notes.filter((n) => !n.synced);

  if (!targets.length) {
    return res.json({
      meeting: serializeMeetingFull(meeting, req),
      createdCount: 0,
      tasks: [],
      message: 'All meeting notes are already synced to Tasks.'
    });
  }

  const createdTasks = [];
  for (const item of targets) {
    const title = `[${meeting.title}] ${item.text}`.slice(0, 200);
    const task = await Task.create({ title, author: req.auth.sub });
    item.synced = true;
    item.taskId = task._id;
    createdTasks.push(task);
  }

  await meeting.save();
  res.status(201).json({
    meeting: serializeMeetingFull(meeting, req),
    createdCount: createdTasks.length,
    tasks: createdTasks,
    message: `Added ${createdTasks.length} task${createdTasks.length > 1 ? 's' : ''} to Tasks.`
  });
}

export async function sendMeetingChat(req, res) {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 600) {
    return res.status(400).json({ message: 'Write a message between 1 and 600 characters.' });
  }

  const [meeting, user] = await Promise.all([
    Meeting.findOne({ slug }),
    User.findById(req.auth.sub).select('firstName lastName email').lean()
  ]);
  if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

  const selfParticipant = meeting.participants.find(
    (p) => String(p.userId) === String(req.auth.sub)
  );
  if (!selfParticipant) {
    return res.status(403).json({ message: 'Join the meeting before sending chat messages.' });
  }

  const fullName = getDisplayName(user);
  const message = {
    id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    author: fullName,
    initials: getInitials(user),
    tone: selfParticipant.tone || pickTone(req.auth.sub),
    time: formatClock(),
    hasDoubt: Boolean(selfParticipant.handRaised),
    text,
    userId: req.auth.sub,
    createdAt: new Date()
  };

  meeting.chat.push(message);
  if (meeting.chat.length > MAX_CHAT_MESSAGES) {
    meeting.chat = meeting.chat.slice(-MAX_CHAT_MESSAGES);
  }
  meeting.captionSpeaker = (user?.firstName || fullName).split(' ')[0];
  meeting.captionText = text.slice(0, 300);

  await Promise.all([
    meeting.save(),
    Message.create({ text: `[${meeting.channel}] ${text}`, channel: meeting.channel, author: req.auth.sub })
  ]);

  res.status(201).json({ meeting: serializeMeetingFull(meeting, req), message });
}
