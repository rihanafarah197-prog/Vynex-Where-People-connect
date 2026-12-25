import Workspace from '../components/Workspace.jsx';
import LiveMeeting from '../components/LiveMeeting.jsx';
import MeetingLobby from '../components/MeetingLobby.jsx';
import CreateMeetingModal from '../components/CreateMeetingModal.jsx';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { workspaceApi, meetingApi, clearAuth } from '../services/api.js';
import {
  ArrowRightIcon,
  BellIcon,
  CheckIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  ChevronsUpDownIcon,
  ClockIcon,
  EqualizerIcon,
  FileTextIcon,
  FolderIcon,
  HandIcon,
  HomeIcon,
  LockIcon,
  LogOutIcon,
  MessageIcon,
  PlusIcon,
  RocketIcon,
  SearchIcon,
  ShieldCheckIcon,
  SparkleSolidIcon,
  SparklesIcon,
  UploadIcon,
  UserPlusIcon,
  UsersIcon,
  VideoIcon,
  XIcon
} from '../components/Icons.jsx';

const NAV_ITEMS = [
  { key: 'home', label: 'Home', Icon: HomeIcon },
  { key: 'messages', label: 'Messages', Icon: MessageIcon },
  { key: 'meetings', label: 'Meetings', Icon: VideoIcon },
  { key: 'teams', label: 'Teams', Icon: UsersIcon },
  { key: 'files', label: 'Files', Icon: FileTextIcon },
  { key: 'tasks', label: 'Tasks', Icon: CheckSquareIcon },
  { key: 'ai', label: 'AI Assistant', Icon: SparklesIcon, badge: 'New', badgeType: 'new' }
];

const STATUS_DOT = {
  Available: '#14d49e',
  Busy: '#f59e0b',
  'Do not disturb': '#f43f5e',
  Away: '#94a3b8'
};

const AVATAR_TONES = ['rose', 'blue', 'green', 'purple', 'amber'];

function renderMessageWithMentions(text = '') {
  const parts = String(text).split(/(@[A-Za-z0-9_]+)/g);
  return parts.map((part, idx) =>
    part.startsWith('@') ? (
      <span className="mention-tag" key={idx}>
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const WORK_VIEWS = ['messages', 'tasks', 'files'];

export default function Home() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState('All updates');
  const [activeNav, setActiveNav] = useState('home');
  const [availability, setAvailability] = useState('Available');

  // Dynamic meeting state (lobby vs admitted room vs hub)
  const [meetingStage, setMeetingStage] = useState(null); // null | 'lobby' | 'room'
  const [activeMeeting, setActiveMeeting] = useState(null);
  const [initialMedia, setInitialMedia] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const navigate = useNavigate();

  const loadOverview = useCallback(async (signal) => {
    try {
      const res = await workspaceApi.overview(signal);
      setData(res);
    } catch (e) {
      if (e?.name !== 'AbortError') setError(e.message);
    }
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    loadOverview(ctrl.signal);
    return () => ctrl.abort();
  }, [loadOverview]);

  // Tab-aware polling on Home so live meeting badges & hand-raised icons stay synced
  useEffect(() => {
    if (meetingStage === 'room' || meetingStage === 'lobby') return;
    const ctrl = new AbortController();
    const id = setInterval(() => {
      if (!document.hidden) loadOverview(ctrl.signal);
    }, 12000);
    return () => {
      ctrl.abort();
      clearInterval(id);
    };
  }, [meetingStage, loadOverview]);

  function logout() {
    clearAuth();
    navigate('/sign-in');
  }

  function showComingSoon(msg) {
    setNotice('');
    setError(msg);
  }

  // Always opens the pre-join permission lobby first — never bypasses straight into the room
  function openMeetingLobby(targetMeeting) {
    if (!targetMeeting) {
      setShowCreateModal(true);
      return;
    }
    setError('');
    setNotice('');
    setActiveMeeting(targetMeeting);
    setMeetingStage('lobby');
    setActiveNav('meetings');
  }

  const handleMeetingAdmitted = useCallback((admittedMeeting, mediaChoices) => {
    setActiveMeeting(admittedMeeting);
    setInitialMedia(mediaChoices || null);
    setMeetingStage('room');
    setActiveNav('meetings');
  }, []);

  const handleMeetingUpdate = useCallback((nextMeeting) => {
    if (nextMeeting) setActiveMeeting(nextMeeting);
  }, []);

  const handleLeaveMeeting = useCallback(
    async (silent = false) => {
      const slug = activeMeeting?.slug;
      setMeetingStage(null);
      setActiveMeeting(null);
      setInitialMedia(null);
      setActiveNav('home');
      if (slug && !silent) {
        try {
          await meetingApi.leave(slug);
          setNotice('You left the meeting. Rejoining will ask for permission again.');
        } catch (err) {
          setError(err.message || 'Could not update leave status.');
        }
      }
      loadOverview();
    },
    [activeMeeting?.slug, loadOverview]
  );

  const handleEndMeeting = useCallback(
    async (slug) => {
      await meetingApi.end(slug);
      setMeetingStage(null);
      setActiveMeeting(null);
      setInitialMedia(null);
      setActiveNav('home');
      setNotice('Meeting ended for all participants.');
      loadOverview();
    },
    [loadOverview]
  );

  function handleMeetingCreated(createdMeeting, mode) {
    setShowCreateModal(false);
    loadOverview();
    if (mode === 'live') {
      openMeetingLobby(createdMeeting);
    } else {
      setNotice(`Scheduled "${createdMeeting.title}".`);
      setActiveNav('meetings');
    }
  }

  const isMeetingMode =
    activeNav === 'meetings' && (meetingStage === 'room' || meetingStage === 'lobby');

  const user = data?.user;
  const isAdmin = user?.role === 'admin';
  const firstName = user?.firstName || user?.email?.split('@')[0] || 'there';
  const fullName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
    : 'Loading…';
  const initials = user?.lastName
    ? `${user.firstName?.[0] || 'V'}${user.lastName[0]}`.toUpperCase()
    : (user?.firstName || user?.email || 'VX').slice(0, 2).toUpperCase();

  const metrics = data?.metrics || {};
  const meetings = data?.meetings || [];
  const primaryLiveMeeting = data?.meeting || null;
  const raisedHandsCount = metrics.totalRaisedHands || 0;
  const onlineMembers = data?.onlineMembers || [];
  const pinnedChannels = data?.pinnedChannels || [
    { name: 'product-launch', channel: '#product-launch', count: 0 },
    { name: 'design-critique', channel: '#design-critique', count: 0 },
    { name: 'eng-platform', channel: '#eng-platform', count: 0 }
  ];

  const allActivity = data?.activity || [];
  const activityItems = allActivity.filter((a) => {
    if (tab === 'All updates') return true;
    if (tab === 'Messages') return a.kind === 'message';
    return a.kind === 'task' || a.kind === 'file';
  });

  const upcomingItems = data?.upcoming || [];
  const formattedDate = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  return (
    <div className={`workspace-shell ${isMeetingMode ? 'is-meeting-mode' : ''}`}>
      {/* ==================== Left Dark Sidebar ==================== */}
      <aside className="workspace-sidebar">
        <Link className="dash-brand" to="/home" onClick={() => setMeetingStage(null)}>
          <div className="dash-logo-card">
            <img src="/assets/vynex-icon.png" alt="VYNEX" />
          </div>
          <div className="dash-brand-copy">
            <strong>VYNEX</strong>
            <small>Where work connects</small>
          </div>
        </Link>

        <button
          type="button"
          className="workspace-switch"
          onClick={() => showComingSoon('Workspace switching is coming soon.')}
        >
          <span className="switch-icon">PD</span>
          <span className="switch-copy">
            <strong>Product & Design</strong>
            <small>
              <i className="online-dot" /> {metrics.members ?? 0} active
            </small>
          </span>
          <ChevronsUpDownIcon size={15} className="switch-chevron" />
        </button>

        <nav className="workspace-nav" aria-label="Workspace navigation">
          {NAV_ITEMS.map(({ key, label, Icon, badge, badgeType }) => {
            const msgCount = key === 'messages' ? metrics.messagesToday || 0 : 0;
            const liveCount = key === 'meetings' ? metrics.liveMeetingsCount || 0 : 0;

            return (
              <button
                key={key}
                type="button"
                className={`side-link ${activeNav === key ? 'active' : ''}`}
                onClick={() => {
                  setError('');
                  setNotice('');
                  if (key === 'meetings') {
                    setActiveNav('meetings');
                    // If not already in room/lobby, show Meetings Hub (does NOT auto-enter room without permission)
                    return;
                  }
                  if (meetingStage === 'room' || meetingStage === 'lobby') {
                    handleLeaveMeeting(false).then(() => setActiveNav(key));
                    return;
                  }
                  setActiveNav(key);
                  if (key === 'home') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  } else if (!WORK_VIEWS.includes(key)) {
                    showComingSoon(`${label} is coming soon in this VYNEX workspace build.`);
                  }
                }}
              >
                <span className="nav-icon-wrap">
                  <Icon size={17} />
                </span>
                <span className="nav-label">{label}</span>
                {key === 'messages' && msgCount > 0 && (
                  <span className="nav-badge-count">{msgCount}</span>
                )}
                {key === 'meetings' && liveCount > 0 && (
                  <span className="nav-badge-live">
                    <i /> Live
                    {raisedHandsCount > 0 && (
                      <span
                        className="nav-hand-indicator"
                        title={`${raisedHandsCount} hand${raisedHandsCount > 1 ? 's' : ''} raised in meeting`}
                        aria-label={`${raisedHandsCount} hand raised`}
                      >
                        <HandIcon size={11} />
                      </span>
                    )}
                  </span>
                )}
                {badge && badgeType === 'new' && <span className="nav-badge-new">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="side-section-label">PINNED CHANNELS</div>
        <div className="channel-list">
          {pinnedChannels.map((ch) => (
            <button
              key={ch.channel}
              type="button"
              className="channel-link"
              onClick={() => setActiveNav('messages')}
            >
              <span className="channel-hash">#</span>
              <span className="channel-name">{ch.name}</span>
              {ch.count > 0 && <i className="channel-dot" />}
            </button>
          ))}
        </div>

        {/* Switch back to dedicated Admin Center (admins only) */}
        {isAdmin && (
          <div className="admin-sidebar-section">
            <Link className="admin-shortcut" to="/admin">
              <span className="admin-shortcut-icon">
                <ShieldCheckIcon size={16} />
              </span>
              <span className="admin-shortcut-text">Admin Center</span>
              <ArrowRightIcon size={14} className="admin-shortcut-arrow" />
            </Link>
          </div>
        )}

        <div className="sidebar-bottom">
          <Link className="profile-mini" to="/account" title="Account settings">
            <span className="profile-avatar">
              {initials}
              <i
                className="status-indicator"
                style={{ background: STATUS_DOT[availability] || '#14d49e' }}
              />
            </span>
            <span className="profile-copy">
              <strong>{fullName}</strong>
              <small>
                {isAdmin ? 'Workspace Admin' : 'Member'} · {availability}
              </small>
            </span>
          </Link>
          <button
            type="button"
            className="logout-btn"
            title="Sign out"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOutIcon size={16} />
          </button>
        </div>
      </aside>

      {/* ==================== Main Workspace Area ==================== */}
      {isMeetingMode ? (
        <main className="workspace-main meeting-main">
          {meetingStage === 'lobby' ? (
            <MeetingLobby
              meeting={activeMeeting}
              user={user}
              initials={initials}
              onAdmitted={handleMeetingAdmitted}
              onCancel={() => {
                setMeetingStage(null);
                setActiveMeeting(null);
                setActiveNav('home');
                loadOverview();
              }}
            />
          ) : (
            <LiveMeeting
              user={user}
              initials={initials}
              meeting={activeMeeting}
              initialMedia={initialMedia}
              onMeetingUpdate={handleMeetingUpdate}
              onLeave={handleLeaveMeeting}
              onEndMeeting={handleEndMeeting}
              onOpenTasks={() => {
                handleLeaveMeeting(false).then(() => setActiveNav('tasks'));
              }}
            />
          )}
        </main>
      ) : (
        <main className="workspace-main">
          <header className="workspace-topbar">
            <label className="global-search">
              <SearchIcon size={16} className="search-icon" />
              <input placeholder="Search messages, channels, files…" />
              <kbd>⌘K</kbd>
            </label>

            <div className="top-actions">
              <button
                type="button"
                className="icon-button bell-button"
                title="Notifications"
                aria-label="Notifications"
                onClick={() => showComingSoon('Notifications panel is coming soon.')}
              >
                <BellIcon size={17} className="bell-icon" />
                {(raisedHandsCount > 0) && <i className="notif-dot" />}
              </button>

              <button
                type="button"
                className="outline-button sprint-button"
                onClick={() => setActiveNav('tasks')}
              >
                <RocketIcon size={15} className="rocket-icon" />
                <span>Tasks board</span>
              </button>

              <button
                type="button"
                className="meeting-button"
                onClick={() => setShowCreateModal(true)}
              >
                <VideoIcon size={15} />
                <span>Start meeting</span>
              </button>

              <Link className="top-avatar" title={fullName} to="/account">
                <span>{initials}</span>
                <i
                  className="status-indicator"
                  style={{ background: STATUS_DOT[availability] || '#14d49e' }}
                />
              </Link>
            </div>
          </header>

          <div className="workspace-content">
            {error && (
              <div className="dashboard-alert" role="status">
                <span>{error}</span>
                <button type="button" onClick={() => setError('')} aria-label="Dismiss message">
                  <XIcon size={15} />
                </button>
              </div>
            )}
            {notice && (
              <div className="dashboard-alert success" role="status">
                <span>{notice}</span>
                <button type="button" onClick={() => setNotice('')} aria-label="Dismiss message">
                  <XIcon size={15} />
                </button>
              </div>
            )}

            {WORK_VIEWS.includes(activeNav) ? (
              <Workspace view={activeNav} />
            ) : activeNav === 'meetings' ? (
              <section className="panel meetings-hub-panel">
                <div className="panel-heading">
                  <div>
                    <h2>Meetings & live rooms</h2>
                    <p>Every join passes through the permission & device check lobby first.</p>
                  </div>
                  <button
                    type="button"
                    className="meeting-button"
                    onClick={() => setShowCreateModal(true)}
                  >
                    <PlusIcon size={15} />
                    <span>New meeting</span>
                  </button>
                </div>

                {meetings.length === 0 ? (
                  <div className="empty-state">
                    <span className="empty-state-icon">
                      <VideoIcon size={20} />
                    </span>
                    <strong>No active or scheduled meetings</strong>
                    <p>Start a live room or schedule one for your team.</p>
                    <button
                      type="button"
                      className="meeting-button"
                      style={{ marginTop: 16 }}
                      onClick={() => setShowCreateModal(true)}
                    >
                      <VideoIcon size={15} />
                      <span>Start your first meeting</span>
                    </button>
                  </div>
                ) : (
                  <div className="meetings-hub-grid">
                    {meetings.map((m) => (
                      <article
                        key={m.slug}
                        className={`meetings-hub-card ${m.live ? 'is-live' : ''}`}
                      >
                        <div className="meetings-hub-top">
                          <span className={`hub-status-pill ${m.live ? 'live' : ''}`}>
                            {m.live ? 'LIVE' : 'SCHEDULED'}
                          </span>
                          {m.requiresApproval && (
                            <span className="hub-lock-pill" title="Requires host approval lobby">
                              <LockIcon size={11} /> Lobby
                            </span>
                          )}
                          {m.isInvited && (
                            <span className="hub-invited-pill">Invited</span>
                          )}
                          {m.raisedHandsCount > 0 && (
                            <span className="home-meeting-hand-tag">
                              <HandIcon size={10} />
                              <span>{m.raisedHandsCount}</span>
                            </span>
                          )}
                        </div>
                        <h3>{m.title}</h3>
                        <p>
                          {m.channel} · hosted by {m.hostName}
                        </p>
                        <div className="meetings-hub-foot">
                          <small>
                            {m.participantCount} in room
                            {m.invitedCount > 0 ? ` · ${m.invitedCount} invited` : ''}
                            {m.waitingCount > 0 ? ` · ${m.waitingCount} waiting` : ''}
                          </small>
                          <button
                            type="button"
                            className={m.live ? 'meeting-cta live' : 'meeting-cta'}
                            onClick={() => openMeetingLobby(m)}
                          >
                            {m.live ? 'Request to join' : 'Open lobby'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* ==================== Hero Welcome Banner ==================== */}
                <section className="welcome-banner">
                  <svg className="banner-arcs" viewBox="0 0 380 220" fill="none" aria-hidden="true">
                    <circle cx="290" cy="40" r="115" stroke="rgba(148,170,235,0.12)" strokeWidth="1" />
                    <circle cx="290" cy="40" r="175" stroke="rgba(148,170,235,0.08)" strokeWidth="1" />
                    <circle cx="340" cy="190" r="90" stroke="rgba(90,120,255,0.10)" strokeWidth="1" />
                  </svg>

                  <div className="banner-copy">
                    <div className="banner-date">{formattedDate}</div>
                    <h1>
                      {getGreeting()}, {firstName}
                    </h1>
                    <p>
                      {metrics.liveMeetingsCount || 0} live meeting
                      {metrics.liveMeetingsCount === 1 ? '' : 's'} now ·{' '}
                      {metrics.openTasks || 0} open task{metrics.openTasks === 1 ? '' : 's'} ·{' '}
                      {metrics.messagesToday || 0} message
                      {metrics.messagesToday === 1 ? '' : 's'} sent today.
                    </p>
                  </div>

                  <div className="banner-actions">
                    {primaryLiveMeeting ? (
                      <div
                        className="live-meeting-pill"
                        role="button"
                        tabIndex={0}
                        onClick={() => openMeetingLobby(primaryLiveMeeting)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openMeetingLobby(primaryLiveMeeting);
                          }
                        }}
                      >
                        <span className="live-pulse-dot" />
                        <div className="live-meeting-meta">
                          <strong>{primaryLiveMeeting.title}</strong>
                          <small>
                            Live · {primaryLiveMeeting.participantCount} in room
                            {primaryLiveMeeting.raisedHandsCount > 0 && (
                              <span
                                className="home-live-hand-badge"
                                title={`${primaryLiveMeeting.raisedHandsCount} hand raised`}
                              >
                                <HandIcon size={10} />
                                <span>{primaryLiveMeeting.raisedHandsCount}</span>
                              </span>
                            )}
                          </small>
                        </div>
                        <span className="live-join-chip">Join</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="live-meeting-pill start-pill"
                        onClick={() => setShowCreateModal(true)}
                      >
                        <VideoIcon size={15} />
                        <div className="live-meeting-meta">
                          <strong>No live meeting</strong>
                          <small>Start one now</small>
                        </div>
                        <span className="live-join-chip">Start</span>
                      </button>
                    )}

                    <div className="status-select-wrap">
                      <span
                        className="status-select-dot"
                        style={{ background: STATUS_DOT[availability] || '#14d49e' }}
                      />
                      <select
                        aria-label="Availability status"
                        value={availability}
                        onChange={(e) => setAvailability(e.target.value)}
                      >
                        <option>Available</option>
                        <option>Busy</option>
                        <option>Do not disturb</option>
                        <option>Away</option>
                      </select>
                      <ChevronDownIcon size={14} className="status-select-chevron" />
                    </div>
                  </div>
                </section>

                {/* ==================== 4 Dynamic Metric Cards ==================== */}
                <section className="metric-grid">
                  <article className="metric-card">
                    <div className="metric-head">
                      <span className="metric-icon blue">
                        <UsersIcon size={17} />
                      </span>
                      <div className="metric-label">
                        <strong>Active members</strong>
                        <small>Workspace accounts</small>
                      </div>
                    </div>
                    <div className="metric-body">
                      <strong className="metric-value">{metrics.members ?? '—'}</strong>
                    </div>
                    <em className="metric-meta positive">
                      {metrics.liveMeetingsCount || 0} live room{metrics.liveMeetingsCount === 1 ? '' : 's'}
                    </em>
                  </article>

                  <article className="metric-card">
                    <div className="metric-head">
                      <span className="metric-icon cyan">
                        <MessageIcon size={17} />
                      </span>
                      <div className="metric-label">
                        <strong>Messages</strong>
                        <small>Total in workspace</small>
                      </div>
                    </div>
                    <div className="metric-body">
                      <strong className="metric-value">{metrics.totalMessages ?? '—'}</strong>
                    </div>
                    <div className="metric-progress">
                      <i
                        style={{
                          width: `${Math.min(100, (metrics.messagesToday || 0) * 10 || 8)}%`
                        }}
                      />
                    </div>
                    <em className="metric-meta link-blue">
                      {metrics.messagesToday ?? 0} sent today
                    </em>
                  </article>

                  <article className="metric-card">
                    <div className="metric-head">
                      <span className="metric-icon mint">
                        <VideoIcon size={17} />
                      </span>
                      <div className="metric-label">
                        <strong>Meetings today</strong>
                        <small>Live & scheduled</small>
                      </div>
                    </div>
                    <div className="metric-body">
                      <strong className="metric-value">{metrics.meetingsToday ?? '—'}</strong>
                    </div>
                    <div className="metric-segments" aria-hidden="true">
                      {Array.from({ length: 8 }).map((_, i) => (
                        <i
                          key={i}
                          className={
                            i < Math.min(8, (metrics.doneMeetingsCount || 0) + (metrics.liveMeetingsCount || 0))
                              ? 'filled'
                              : ''
                          }
                        />
                      ))}
                    </div>
                    <em className="metric-meta positive">
                      {metrics.doneMeetingsCount || 0} done · {metrics.liveMeetingsCount || 0} live
                      now
                    </em>
                  </article>

                  <article className="metric-card">
                    <div className="metric-head">
                      <span className="metric-icon orange">
                        <FolderIcon size={17} />
                      </span>
                      <div className="metric-label">
                        <strong>Files shared</strong>
                        <small>Docs, decks & uploads</small>
                      </div>
                    </div>
                    <div className="metric-body">
                      <strong className="metric-value">{metrics.filesShared ?? '—'}</strong>
                    </div>
                    <em className="metric-meta positive">
                      {metrics.openTasks ?? 0} open task{metrics.openTasks === 1 ? '' : 's'}
                    </em>
                  </article>
                </section>

                {/* ==================== Main 2-Column Content ==================== */}
                <section className="dashboard-columns">
                  <article className="panel activity-panel">
                    <div className="panel-heading">
                      <div>
                        <h2>Channel & workspace activity</h2>
                        <p>Live messages, tasks and file updates from MongoDB</p>
                      </div>
                      <button
                        type="button"
                        className="panel-link"
                        onClick={() => setActiveNav('messages')}
                      >
                        Open inbox
                      </button>
                    </div>

                    <div className="activity-tabs" role="tablist" aria-label="Filter activity">
                      {['All updates', 'Messages', 'Tasks & Files'].map((t) => (
                        <button
                          key={t}
                          type="button"
                          role="tab"
                          aria-selected={tab === t}
                          className={tab === t ? 'selected' : ''}
                          onClick={() => setTab(t)}
                        >
                          {t}
                        </button>
                      ))}
                    </div>

                    {activityItems.length === 0 ? (
                      <div className="empty-state" style={{ padding: '36px 16px' }}>
                        <strong>No recent activity yet</strong>
                        <p>Send a message, create a task, or upload a file to see updates here.</p>
                      </div>
                    ) : (
                      <div className="activity-feed">
                        {activityItems.map((a, idx) => (
                          <div
                            className="activity-item"
                            key={a.id}
                            style={{ animationDelay: `${idx * 0.04}s` }}
                          >
                            <span className={`activity-avatar ${a.tone || 'blue'}`}>
                              {a.initials}
                            </span>
                            <div className="activity-copy">
                              <div className="activity-title-line">
                                <strong>{a.name}</strong>
                                <span className="channel-tag">{a.channel}</span>
                              </div>
                              <p>{renderMessageWithMentions(a.message)}</p>
                              <button
                                type="button"
                                className="activity-reply-btn"
                                onClick={() =>
                                  setActiveNav(
                                    a.kind === 'task'
                                      ? 'tasks'
                                      : a.kind === 'file'
                                      ? 'files'
                                      : 'messages'
                                  )
                                }
                              >
                                {a.kind === 'task'
                                  ? 'View task'
                                  : a.kind === 'file'
                                  ? 'Open files'
                                  : 'Reply'}
                              </button>
                            </div>
                            <small className="activity-time">{a.time}</small>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  <div className="right-rail">
                    <article className="panel meetings-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Upcoming meetings</h2>
                          <p>Video rooms and huddles</p>
                        </div>
                        <button
                          type="button"
                          className="panel-link"
                          onClick={() => setActiveNav('meetings')}
                        >
                          All rooms
                        </button>
                      </div>

                      {upcomingItems.length === 0 ? (
                        <div className="empty-state" style={{ padding: '26px 12px' }}>
                          <strong>No meetings yet</strong>
                          <p>Start a live room or schedule one for your team.</p>
                          <button
                            type="button"
                            className="meeting-cta live"
                            style={{ marginTop: 12 }}
                            onClick={() => setShowCreateModal(true)}
                          >
                            Start meeting
                          </button>
                        </div>
                      ) : (
                        <div className="meeting-list">
                          {upcomingItems.slice(0, 4).map((m) => (
                            <div
                              className={`meeting-row ${m.live ? 'meeting-live' : ''}`}
                              key={m.slug}
                            >
                              <span className="meeting-time">{m.time}</span>
                              <div className="meeting-copy">
                                <strong>
                                  {m.title}
                                  {m.isInvited && (
                                    <span className="hub-invited-pill">Invited</span>
                                  )}
                                  {m.raisedHandsCount > 0 && (
                                    <span
                                      className="home-meeting-hand-tag"
                                      title={`${m.raisedHandsCount} hand raised for a doubt`}
                                    >
                                      <HandIcon size={10} />
                                      <span>{m.raisedHandsCount}</span>
                                    </span>
                                  )}
                                  {m.requiresApproval && (
                                    <span
                                      className="home-meeting-lock-tag"
                                      title="Permission lobby required"
                                    >
                                      <LockIcon size={9} />
                                    </span>
                                  )}
                                </strong>
                                <small>{m.detail}</small>
                              </div>
                              {m.live && (
                                <span className="meeting-eq" aria-hidden="true">
                                  <EqualizerIcon />
                                </span>
                              )}
                              <button
                                type="button"
                                className={m.live ? 'meeting-cta live' : 'meeting-cta'}
                                onClick={() => openMeetingLobby(meetings.find((x) => x.slug === m.slug) || m)}
                              >
                                {m.live ? 'Join' : 'Open'}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </article>

                    <article className="brief-card">
                      <div className="brief-title">
                        <span className="brief-icon-badge">
                          <SparkleSolidIcon size={15} />
                        </span>
                        <h2>Your daily brief</h2>
                      </div>
                      <p>
                        <strong>{metrics.liveMeetingsCount || 0} live meeting</strong>
                        {metrics.liveMeetingsCount === 1 ? '' : 's'} active right now
                        {raisedHandsCount > 0 ? ` with ${raisedHandsCount} hand raised.` : '.'}
                      </p>
                      <p>
                        <strong>{metrics.openTasks || 0} open task</strong>
                        {metrics.openTasks === 1 ? '' : 's'} waiting across your workspace.
                      </p>
                      <p>
                        <strong>{metrics.messagesToday || 0} message</strong>
                        {metrics.messagesToday === 1 ? '' : 's'} posted today.
                      </p>
                      <button
                        type="button"
                        className="brief-cta"
                        onClick={() => setActiveNav('tasks')}
                      >
                        <span>Review open tasks</span>
                        <ArrowRightIcon size={14} className="link-arrow" />
                      </button>
                    </article>

                    <article className="panel team-panel">
                      <div className="panel-heading">
                        <div>
                          <h2>Team pulse</h2>
                          <p>Active accounts and pinned channels</p>
                        </div>
                        <span className="pulse-count">{metrics.members || 0} active</span>
                      </div>
                      <div className="team-avatars">
                        {onlineMembers.slice(0, 5).map((u) => (
                          <span key={u.id} className={`av-${u.tone || 'blue'}`} title={u.name}>
                            {u.initials}
                          </span>
                        ))}
                        {onlineMembers.length > 5 && (
                          <small>+{onlineMembers.length - 5} more</small>
                        )}
                      </div>
                      {pinnedChannels.map((ch) => (
                        <div className="team-channel" key={ch.channel}>
                          <strong>{ch.channel}</strong>
                          <small className={ch.count === 0 ? 'caught-up' : ''}>
                            {ch.count === 0 ? 'Caught up' : `${ch.count} msg${ch.count === 1 ? '' : 's'}`}
                          </small>
                        </div>
                      ))}
                    </article>
                  </div>
                </section>

                {/* ==================== Quick Actions ==================== */}
                <section className="quick-actions" aria-label="Quick actions">
                  <button type="button" onClick={() => setActiveNav('messages')}>
                    <span className="qa-icon blue">
                      <PlusIcon size={18} />
                    </span>
                    <span>
                      <strong>New message</strong>
                      <small>Message a channel or DM</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => setShowCreateModal(true)}>
                    <span className="qa-icon mint">
                      <VideoIcon size={18} />
                    </span>
                    <span>
                      <strong>New meeting</strong>
                      <small>Live room with lobby gate</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => setActiveNav('files')}>
                    <span className="qa-icon orange">
                      <UploadIcon size={18} />
                    </span>
                    <span>
                      <strong>Upload file</strong>
                      <small>Share to a team channel</small>
                    </span>
                  </button>
                  <button type="button" onClick={() => setActiveNav('tasks')}>
                    <span className="qa-icon purple">
                      <UserPlusIcon size={18} />
                    </span>
                    <span>
                      <strong>Manage tasks</strong>
                      <small>Track meeting action items</small>
                    </span>
                  </button>
                </section>
              </>
            )}
          </div>
        </main>
      )}

      {showCreateModal && (
        <CreateMeetingModal
          onClose={() => setShowCreateModal(false)}
          onCreated={handleMeetingCreated}
        />
      )}
    </div>
  );
}
