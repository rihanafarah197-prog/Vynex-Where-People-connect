import User from '../models/User.js';
import AccessRequest from '../models/AccessRequest.js';
import Meeting, { pickTone } from '../models/Meeting.js';
import { Message, Task, File } from '../models/content.js';
import { serializeMeetingSummary } from './meeting.controller.js';

function getInitials(user) {
  if (user?.lastName) {
    return `${user.firstName?.[0] || 'V'}${user.lastName[0]}`.toUpperCase();
  }
  return (user?.firstName || user?.email || 'VX').slice(0, 2).toUpperCase();
}

function getDisplayName(user) {
  if (!user) return 'Team member';
  return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Team member';
}

function formatTimeAgo(date) {
  if (!date) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getOverview(req, res) {
  const today = startOfToday();
  const viewerId = String(req.auth.sub);

  const [
    user,
    members,
    pendingRequests,
    totalMessages,
    messagesToday,
    filesShared,
    openTasks,
    meetingsTodayCount,
    doneMeetingsCount,
    activeMeetingsDocs,
    onlineUsers,
    recentMessages,
    recentTasks,
    recentFiles,
    channelAgg
  ] = await Promise.all([
    User.findById(req.auth.sub).select('firstName lastName email role').lean(),
    User.countDocuments({ isActive: true }),
    AccessRequest.countDocuments({ status: 'pending' }),
    Message.countDocuments(),
    Message.countDocuments({ createdAt: { $gte: today } }),
    File.countDocuments(),
    Task.countDocuments({ done: false }),
    Meeting.countDocuments({
      $or: [{ status: 'live' }, { scheduledFor: { $gte: today } }]
    }),
    Meeting.countDocuments({ status: 'ended', endedAt: { $gte: today } }),
    Meeting.find({ status: { $in: ['live', 'scheduled'] } })
      .select(
        'slug title description channel hostId hostName status requiresApproval recording scheduledFor startedAt endedAt maxParticipants participants lobby invitedUsers createdAt'
      )
      .sort({ status: 1, scheduledFor: 1, createdAt: -1 })
      .limit(12)
      .lean(),
    User.find({ isActive: true })
      .select('firstName lastName email role')
      .sort({ updatedAt: -1 })
      .limit(12)
      .lean(),
    Message.find()
      .sort({ createdAt: -1 })
      .limit(6)
      .populate('author', 'firstName lastName email')
      .lean(),
    Task.find()
      .sort({ createdAt: -1 })
      .limit(4)
      .populate('author', 'firstName lastName email')
      .lean(),
    File.find()
      .select('name size author createdAt')
      .sort({ createdAt: -1 })
      .limit(4)
      .populate('author', 'firstName lastName email')
      .lean(),
    Message.aggregate([
      { $match: { channel: { $in: ['#product-launch', '#design-critique', '#eng-platform'] } } },
      { $group: { _id: '$channel', count: { $sum: 1 } } }
    ])
  ]);

  if (!user) return res.status(404).json({ message: 'User not found.' });

  const meetings = activeMeetingsDocs.map((m) => serializeMeetingSummary(m, viewerId));
  const liveMeetings = meetings.filter((m) => m.live);
  const primaryLiveMeeting = liveMeetings[0] || null;
  const totalRaisedHands = liveMeetings.reduce((acc, m) => acc + (m.raisedHandsCount || 0), 0);
  const totalWaitingLobby = liveMeetings.reduce((acc, m) => acc + (m.waitingCount || 0), 0);

  const channelCounts = new Map(channelAgg.map((c) => [c._id, c.count]));
  const pinnedChannels = ['#product-launch', '#design-critique', '#eng-platform'].map((ch) => ({
    name: ch.slice(1),
    channel: ch,
    count: channelCounts.get(ch) || 0
  }));

  const activity = [
    ...recentMessages.map((m) => ({
      id: `msg-${m._id}`,
      kind: 'message',
      initials: getInitials(m.author),
      name: getDisplayName(m.author),
      channel: m.channel || '#general',
      message: m.text,
      time: formatTimeAgo(m.createdAt),
      createdAt: m.createdAt,
      tone: pickTone(m.author?._id || m.author?.email)
    })),
    ...recentTasks.map((t) => ({
      id: `task-${t._id}`,
      kind: 'task',
      initials: getInitials(t.author),
      name: getDisplayName(t.author),
      channel: 'Tasks',
      message: `${t.done ? 'Completed' : 'Created'} task: ${t.title}`,
      time: formatTimeAgo(t.createdAt),
      createdAt: t.createdAt,
      tone: pickTone(t.author?._id || t.author?.email)
    })),
    ...recentFiles.map((f) => ({
      id: `file-${f._id}`,
      kind: 'file',
      initials: getInitials(f.author),
      name: getDisplayName(f.author),
      channel: 'Files',
      message: `Shared file: ${f.name}`,
      time: formatTimeAgo(f.createdAt),
      createdAt: f.createdAt,
      tone: pickTone(f.author?._id || f.author?.email)
    }))
  ]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  const upcoming = meetings.map((m) => {
    const dt = m.scheduledFor ? new Date(m.scheduledFor) : new Date();
    const time = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    const hostFirst = (m.hostName || 'Host').split(' ')[0];
    return {
      slug: m.slug,
      time,
      title: m.title,
      detail: m.live
        ? `${m.participantCount} in room · ${hostFirst} hosting`
        : `${m.channel} · ${hostFirst} hosting`,
      live: m.live,
      requiresApproval: m.requiresApproval,
      invitedCount: m.invitedCount || 0,
      isInvited: Boolean(m.isInvited),
      raisedHandsCount: m.raisedHandsCount,
      waitingCount: m.waitingCount,
      participantCount: m.participantCount,
      accessState: m.accessState
    };
  });

  res.json({
    user,
    metrics: {
      members,
      pendingRequests,
      totalMessages,
      messagesToday,
      filesShared,
      openTasks,
      meetingsToday: meetingsTodayCount,
      liveMeetingsCount: liveMeetings.length,
      doneMeetingsCount,
      totalRaisedHands,
      totalWaitingLobby
    },
    meeting: primaryLiveMeeting,
    meetings,
    upcoming,
    activity,
    pinnedChannels,
    onlineMembers: onlineUsers.map((u) => ({
      id: String(u._id),
      initials: getInitials(u),
      name: getDisplayName(u),
      role: u.role,
      tone: pickTone(u._id)
    }))
  });
}
