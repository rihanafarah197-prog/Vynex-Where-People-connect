import { useEffect, useMemo, useRef, useState } from 'react';
import { meetingApi } from '../services/api.js';
import {
  ArrowLeftIcon,
  CheckIcon,
  HandIcon,
  MicIcon,
  MicOffIcon,
  PhoneOffIcon,
  ScreenShareIcon,
  SearchIcon,
  SendIcon,
  UserPlusIcon,
  VideoIcon,
  VideoOffIcon,
  XIcon
} from './Icons.jsx';

function formatTimer(totalSeconds) {
  const safe = Math.max(0, totalSeconds);
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return [hrs, mins, secs].map((v) => String(v).padStart(2, '0')).join(':');
}

function getGridClass(count) {
  if (count <= 1) return 'meeting-grid cols-1';
  if (count <= 2) return 'meeting-grid cols-2';
  if (count <= 4) return 'meeting-grid cols-2';
  return 'meeting-grid cols-3';
}

export default function LiveMeeting({
  user,
  initials = 'VX',
  meeting,
  initialMedia,
  onMeetingUpdate,
  onLeave,
  onEndMeeting,
  onOpenTasks
}) {
  const [rightTab, setRightTab] = useState('notes');
  const [elapsed, setElapsed] = useState(() => {
    if (meeting?.startedAt) {
      return Math.max(0, Math.floor((Date.now() - new Date(meeting.startedAt).getTime()) / 1000));
    }
    return 0;
  });
  const [micOn, setMicOn] = useState(
    typeof initialMedia?.micOn === 'boolean' ? initialMedia.micOn : true
  );
  const [cameraOn, setCameraOn] = useState(
    typeof initialMedia?.cameraOn === 'boolean' ? initialMedia.cameraOn : true
  );
  const [screenSharing, setScreenSharing] = useState(false);

  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [syncingTasks, setSyncingTasks] = useState(false);
  const [tasksSyncedMsg, setTasksSyncedMsg] = useState('');
  const [tasksSyncedErr, setTasksSyncedErr] = useState('');

  const [chatDraft, setChatDraft] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [panelErr, setPanelErr] = useState('');
  const [lobbyBusyId, setLobbyBusyId] = useState('');
  const [endingBusy, setEndingBusy] = useState(false);

  // Manual member invite panel inside People tab
  const [showInvitePanel, setShowInvitePanel] = useState(false);
  const [inviteSearch, setInviteSearch] = useState('');
  const [inviteDirectory, setInviteDirectory] = useState([]);
  const [inviteBusyId, setInviteBusyId] = useState('');
  const [inviteNotice, setInviteNotice] = useState('');

  const chatEndRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const screenVideoRef = useRef(null);
  const screenStreamRef = useRef(null);
  const prevChatLenRef = useRef((meeting?.chat || []).length);

  const participants = useMemo(() => meeting?.participants || [], [meeting?.participants]);
  const lobby = useMemo(() => meeting?.lobby || [], [meeting?.lobby]);
  const invitedUsers = useMemo(() => meeting?.invitedUsers || [], [meeting?.invitedUsers]);
  const notes = useMemo(() => meeting?.notes || [], [meeting?.notes]);
  const chatMessages = useMemo(() => meeting?.chat || [], [meeting?.chat]);
  const recording = Boolean(meeting?.recording);
  const canManage = Boolean(meeting?.isHost) || user?.role === 'admin';

  const selfParticipant = useMemo(
    () => participants.find((p) => p.isSelf),
    [participants]
  );
  const raisedHands = useMemo(
    () => participants.filter((p) => p.handRaised),
    [participants]
  );

  // Local media preview inside the room (only if permission allows)
  useEffect(() => {
    let cancelled = false;
    async function attachStream() {
      if (!cameraOn && !micOn) {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
          localStreamRef.current = null;
        }
        if (localVideoRef.current) localVideoRef.current.srcObject = null;
        return;
      }
      if (initialMedia?.mediaPermission === 'denied' || initialMedia?.mediaPermission === 'skipped') {
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) return;
      if (localStreamRef.current) {
        localStreamRef.current.getVideoTracks().forEach((t) => {
          t.enabled = cameraOn;
        });
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = micOn;
        });
        if (localVideoRef.current) {
          localVideoRef.current.srcObject =
            cameraOn && localStreamRef.current.getVideoTracks().length
              ? localStreamRef.current
              : null;
        }
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: initialMedia?.mediaPermission === 'granted' || initialMedia?.mediaPermission === 'video-only'
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.getVideoTracks().forEach((t) => {
          t.enabled = cameraOn;
        });
        stream.getAudioTracks().forEach((t) => {
          t.enabled = micOn;
        });
        localStreamRef.current = stream;
        if (localVideoRef.current && cameraOn && stream.getVideoTracks().length) {
          localVideoRef.current.srcObject = stream;
        }
      } catch {
        // Gracefully fall back to avatar tile
      }
    }
    attachStream();
    return () => {
      cancelled = true;
    };
  }, [cameraOn, micOn, initialMedia?.mediaPermission]);

  // Always stop hardware camera/mic & screen share tracks when leaving the meeting room
  useEffect(() => {
    return () => {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
    };
  }, []);

  // Keep screen share <video> synced when mounted
  useEffect(() => {
    if (screenSharing && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenSharing]);

  // Tick timer from real server startedAt
  useEffect(() => {
    const compute = () => {
      if (!meeting?.startedAt) return 0;
      return Math.max(0, Math.floor((Date.now() - new Date(meeting.startedAt).getTime()) / 1000));
    };
    setElapsed(compute());
    const id = setInterval(() => setElapsed(compute()), 1000);
    return () => clearInterval(id);
  }, [meeting?.startedAt]);

  // Smart polling for live multi-user sync (pauses while tab is hidden)
  useEffect(() => {
    if (!meeting?.slug) return;
    let active = true;
    const ctrl = new AbortController();

    async function refresh() {
      if (document.hidden || !active) return;
      try {
        const res = await meetingApi.get(meeting.slug, ctrl.signal);
        if (!active || !res?.meeting) return;
        if (res.meeting.status === 'ended' || res.meeting.accessState !== 'admitted') {
          onLeave(true);
          return;
        }
        onMeetingUpdate?.(res.meeting);
      } catch {
        // Retry silently next tick
      }
    }

    const id = setInterval(refresh, 4000);
    return () => {
      active = false;
      ctrl.abort();
      clearInterval(id);
    };
  }, [meeting?.slug, onMeetingUpdate, onLeave]);

  // Track unread chat messages arriving from other participants
  useEffect(() => {
    const prev = prevChatLenRef.current;
    if (chatMessages.length > prev && rightTab !== 'chat') {
      setUnreadChat((u) => u + (chatMessages.length - prev));
    }
    prevChatLenRef.current = chatMessages.length;
    if (rightTab === 'chat') {
      setUnreadChat(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages.length, rightTab]);

  async function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    meetingApi
      .updateMyMedia(meeting.slug, { micOn: next })
      .then((res) => onMeetingUpdate?.(res.meeting))
      .catch(() => {});
  }

  async function toggleCamera() {
    const next = !cameraOn;
    setCameraOn(next);
    meetingApi
      .updateMyMedia(meeting.slug, { cameraOn: next })
      .then((res) => onMeetingUpdate?.(res.meeting))
      .catch(() => {});
  }

  function stopScreenShare(syncServer = true) {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      screenStreamRef.current = null;
    }
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = null;
    }
    setScreenSharing(false);
    if (syncServer && meeting?.slug) {
      meetingApi
        .updateMyMedia(meeting.slug, { screenSharing: false })
        .then((res) => onMeetingUpdate?.(res.meeting))
        .catch(() => {});
    }
  }

  async function toggleScreenShare() {
    setPanelErr('');
    if (screenSharing) {
      stopScreenShare(true);
      return;
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setPanelErr('Screen sharing is not supported in this browser or requires HTTPS / localhost.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: 'always' },
        audio: false
      });
      const [videoTrack] = stream.getVideoTracks();
      if (videoTrack) {
        videoTrack.onended = () => stopScreenShare(true);
      }
      screenStreamRef.current = stream;
      setScreenSharing(true);
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
      }
      meetingApi
        .updateMyMedia(meeting.slug, { screenSharing: true })
        .then((res) => onMeetingUpdate?.(res.meeting))
        .catch(() => {});
    } catch (err) {
      setScreenSharing(false);
      if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') {
        setPanelErr('Screen sharing was cancelled or permission was denied.');
      } else {
        setPanelErr(err?.message || 'Could not start screen sharing.');
      }
    }
  }

  async function handleToggleRecording() {
    setPanelErr('');
    try {
      const res = await meetingApi.setRecording(meeting.slug, !recording);
      onMeetingUpdate?.(res.meeting);
    } catch (err) {
      setPanelErr(err.message || 'Could not update recording status.');
    }
  }

  async function handleToggleHand(participantId) {
    setPanelErr('');
    const target = participants.find((p) => p.id === participantId);
    const nextHand = target ? !target.handRaised : undefined;
    try {
      const res = await meetingApi.toggleHand(meeting.slug, participantId, nextHand);
      onMeetingUpdate?.(res.meeting);
    } catch (err) {
      setPanelErr(err.message || 'Could not update raised hand status.');
    }
  }

  async function handleLobbyDecision(userId, decision) {
    setLobbyBusyId(userId);
    setPanelErr('');
    try {
      const res = await meetingApi.decideLobby(meeting.slug, userId, decision);
      onMeetingUpdate?.(res.meeting);
    } catch (err) {
      setPanelErr(err.message || 'Could not update join request.');
    } finally {
      setLobbyBusyId('');
    }
  }

  // Load workspace member directory when Invite panel is opened
  useEffect(() => {
    if (!showInvitePanel) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      meetingApi
        .directory(inviteSearch.trim(), ctrl.signal)
        .then((res) => setInviteDirectory(res.members || []))
        .catch(() => {});
    }, 150);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [showInvitePanel, inviteSearch]);

  async function handleInviteMember(member) {
    setInviteBusyId(member.id);
    setPanelErr('');
    setInviteNotice('');
    try {
      const res = await meetingApi.addInvites(meeting.slug, { userIds: [member.id] });
      if (res?.meeting) onMeetingUpdate?.(res.meeting);
      setInviteNotice(res.message || `Invited ${member.name}.`);
    } catch (err) {
      setPanelErr(err.message || 'Could not invite member.');
    } finally {
      setInviteBusyId('');
    }
  }

  async function handleRemoveInvite(userId) {
    setInviteBusyId(userId);
    setPanelErr('');
    try {
      const res = await meetingApi.removeInvite(meeting.slug, userId);
      if (res?.meeting) onMeetingUpdate?.(res.meeting);
    } catch (err) {
      setPanelErr(err.message || 'Could not remove invite.');
    } finally {
      setInviteBusyId('');
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    const text = noteDraft.trim();
    if (!text || savingNote) return;
    setSavingNote(true);
    setTasksSyncedMsg('');
    setTasksSyncedErr('');
    try {
      const res = await meetingApi.addNote(meeting.slug, text);
      if (res?.meeting) onMeetingUpdate?.(res.meeting);
      setNoteDraft('');
    } catch (err) {
      setTasksSyncedErr(err.message || 'Could not save meeting note.');
    } finally {
      setSavingNote(false);
    }
  }

  async function handleTurnActionsIntoTasks() {
    setSyncingTasks(true);
    setTasksSyncedErr('');
    setTasksSyncedMsg('');
    try {
      const res = await meetingApi.turnActionsIntoTasks(meeting.slug);
      if (res?.meeting) onMeetingUpdate?.(res.meeting);
      setTasksSyncedMsg(
        res?.message ||
          `Added ${res?.createdCount || 0} task${res?.createdCount === 1 ? '' : 's'} to Tasks.`
      );
    } catch (err) {
      setTasksSyncedErr(err.message || 'Could not sync tasks right now.');
    } finally {
      setSyncingTasks(false);
    }
  }

  async function handleSendChat(e) {
    e.preventDefault();
    const text = chatDraft.trim();
    if (!text || sendingChat) return;
    setSendingChat(true);
    setPanelErr('');
    try {
      const res = await meetingApi.sendChat(meeting.slug, text);
      if (res?.meeting) onMeetingUpdate?.(res.meeting);
      setChatDraft('');
      if (rightTab !== 'chat') setUnreadChat((c) => c + 1);
    } catch (err) {
      setPanelErr(err.message || 'Could not send chat message.');
    } finally {
      setSendingChat(false);
    }
  }

  function handleLeaveClick() {
    stopScreenShare(false);
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    onLeave(false);
  }

  async function handleEndClick() {
    if (!onEndMeeting || endingBusy) return;
    setEndingBusy(true);
    setPanelErr('');
    try {
      stopScreenShare(false);
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      await onEndMeeting(meeting.slug);
    } catch (err) {
      setPanelErr(err.message || 'Could not end meeting.');
      setEndingBusy(false);
    }
  }

  return (
    <div className="meeting-room">
      {/* ==================== Center Meeting Stage ==================== */}
      <section className="meeting-stage" aria-label="Live meeting stage">
        <header className="meeting-header">
          <div className="meeting-header-left">
            <button
              type="button"
              className="meeting-back-btn"
              onClick={handleLeaveClick}
              title="Leave and return to Home"
              aria-label="Leave and return to Home"
            >
              <ArrowLeftIcon size={17} />
            </button>
            <div className="meeting-title-group">
              <h1>{meeting?.title || 'Live meeting'}</h1>
              <p>
                {meeting?.channel || '#general'} · hosted by {meeting?.hostName || 'Host'} ·{' '}
                {participants.length} in room
                {raisedHands.length > 0 && (
                  <span className="meeting-subtitle-hand">
                    <HandIcon size={12} />
                    <span>
                      {raisedHands.length} hand{raisedHands.length > 1 ? 's' : ''} raised
                    </span>
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="meeting-header-right">
            <button
              type="button"
              className={`meeting-rec-pill ${recording ? 'is-recording' : 'is-paused'}`}
              onClick={handleToggleRecording}
              title={recording ? 'Recording active — click to pause' : 'Click to start recording'}
            >
              <i className="meeting-rec-dot" />
              <span>{recording ? 'REC' : 'PAUSED'}</span>
            </button>
            <div className="meeting-timer-pill" aria-label="Meeting duration">
              {formatTimer(elapsed)}
            </div>
          </div>
        </header>

        {/* Live Screen Share Spotlight Stage */}
        {screenSharing && (
          <div className="screen-share-stage" aria-label="Shared screen preview">
            <video
              ref={screenVideoRef}
              autoPlay
              muted
              playsInline
              className="screen-share-video"
            />
            <div className="screen-share-bar">
              <span className="screen-share-label">
                <ScreenShareIcon size={14} />
                <span>You are sharing your screen</span>
              </span>
              <button
                type="button"
                className="screen-share-stop-btn"
                onClick={() => stopScreenShare(true)}
              >
                Stop sharing
              </button>
            </div>
          </div>
        )}

        {/* Dynamic Participant Tiles */}
        <div
          className={
            screenSharing
              ? 'meeting-grid cols-strip'
              : getGridClass(participants.length)
          }
          role="list"
          aria-label="Meeting participants"
        >
          {participants.map((p) => {
            const tileInitials = p.isSelf ? initials : p.initials;
            const isMuted = p.isSelf ? !micOn : !p.micOn;
            const isCamOff = p.isSelf ? !cameraOn : !p.cameraOn;
            const showLocalVideo =
              p.isSelf &&
              cameraOn &&
              (initialMedia?.mediaPermission === 'granted' ||
                initialMedia?.mediaPermission === 'video-only');

            return (
              <article
                key={p.id}
                role="listitem"
                className={`participant-tile tile-${p.isSelf ? 'self' : p.tone || 'blue'} ${
                  p.isSelf ? 'is-self' : ''
                } ${p.handRaised ? 'has-hand-raised' : ''} ${isCamOff ? 'cam-off' : ''}`}
              >
                {p.handRaised && (
                  <button
                    type="button"
                    className="tile-hand-badge"
                    onClick={() => (p.isSelf || canManage ? handleToggleHand(p.id) : null)}
                    title={
                      p.isSelf
                        ? 'Your hand is raised — click to lower'
                        : canManage
                        ? `${p.name} raised their hand — click to lower`
                        : `${p.name} raised their hand for a doubt`
                    }
                    aria-label={
                      p.isSelf
                        ? 'Lower your raised hand'
                        : `${p.name} raised hand`
                    }
                  >
                    <HandIcon size={13} className="hand-wave-icon" />
                    <span>Hand raised</span>
                  </button>
                )}

                {p.screenSharing && (
                  <div className="tile-sharing-badge">
                    <ScreenShareIcon size={12} />
                    <span>Sharing</span>
                  </div>
                )}

                {showLocalVideo ? (
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="tile-video-preview"
                  />
                ) : (
                  <div className={`tile-avatar avatar-${p.isSelf ? 'self' : p.tone || 'blue'}`}>
                    <span>{tileInitials}</span>
                  </div>
                )}

                <div className="tile-name-pill">
                  {isMuted && (
                    <span className="tile-muted-icon" aria-label="Muted">
                      <MicOffIcon size={13} />
                    </span>
                  )}
                  <span>
                    {p.isSelf ? `You${p.role ? ` · ${p.role}` : ''}` : p.role ? `${p.name} · ${p.role}` : p.name}
                  </span>
                </div>
              </article>
            );
          })}
        </div>

        {/* Live Caption / Last message */}
        <div className="meeting-caption" role="status" aria-live="polite">
          {meeting?.captionText ? (
            <>
              <strong>{meeting.captionSpeaker || 'Update'}:</strong>{' '}
              <span>{meeting.captionText}</span>
            </>
          ) : (
            <span>
              You are live in <strong>{meeting?.title}</strong>. Share a note or message in chat to
              get started.
            </span>
          )}
        </div>

        {/* Bottom Meeting Controls */}
        <div className="meeting-controls-wrap">
          <div className="meeting-controls" role="toolbar" aria-label="Meeting controls">
            <button
              type="button"
              className={`ctrl-btn ${!micOn ? 'is-off' : ''}`}
              onClick={toggleMic}
              title={micOn ? 'Mute microphone' : 'Unmute microphone'}
              aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
              aria-pressed={!micOn}
            >
              {micOn ? <MicIcon size={19} /> : <MicOffIcon size={19} />}
            </button>

            <button
              type="button"
              className={`ctrl-btn ${!cameraOn ? 'is-off' : ''}`}
              onClick={toggleCamera}
              title={cameraOn ? 'Turn off camera' : 'Turn on camera'}
              aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
              aria-pressed={!cameraOn}
            >
              {cameraOn ? <VideoIcon size={19} /> : <VideoOffIcon size={19} />}
            </button>

            <button
              type="button"
              className={`ctrl-btn ${screenSharing ? 'is-active-blue' : ''}`}
              onClick={toggleScreenShare}
              title={screenSharing ? 'Stop sharing screen' : 'Share screen'}
              aria-label={screenSharing ? 'Stop sharing screen' : 'Share screen'}
              aria-pressed={screenSharing}
            >
              <ScreenShareIcon size={19} />
            </button>

            <button
              type="button"
              className={`ctrl-btn ${selfParticipant?.handRaised ? 'is-hand-active' : ''}`}
              onClick={() => handleToggleHand('me')}
              title={selfParticipant?.handRaised ? 'Lower your hand' : 'Raise hand for a doubt'}
              aria-label={selfParticipant?.handRaised ? 'Lower your hand' : 'Raise hand'}
              aria-pressed={Boolean(selfParticipant?.handRaised)}
            >
              <HandIcon size={19} />
            </button>

            <button
              type="button"
              className="ctrl-leave-btn"
              onClick={handleLeaveClick}
              aria-label="Leave meeting"
            >
              <PhoneOffIcon size={16} />
              <span>Leave</span>
            </button>

            {canManage && onEndMeeting && (
              <button
                type="button"
                className="ctrl-end-btn"
                onClick={handleEndClick}
                disabled={endingBusy}
                title="End meeting for everyone"
              >
                {endingBusy ? 'Ending…' : 'End'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* ==================== Right Meeting Rail ==================== */}
      <aside className="meeting-rail" aria-label="Meeting panel">
        <div className="meeting-rail-tabs" role="tablist" aria-label="Meeting side panel">
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'notes'}
            className={rightTab === 'notes' ? 'active' : ''}
            onClick={() => setRightTab('notes')}
          >
            AI notes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'people'}
            className={rightTab === 'people' ? 'active' : ''}
            onClick={() => setRightTab('people')}
          >
            <span>People · {participants.length}</span>
            {raisedHands.length > 0 && (
              <span
                className="tab-hand-dot"
                title={`${raisedHands.length} hand raised`}
                aria-label={`${raisedHands.length} hand raised`}
              >
                <HandIcon size={11} />
              </span>
            )}
            {lobby.length > 0 && canManage && (
              <span className="tab-lobby-count" title={`${lobby.length} waiting to join`}>
                {lobby.length}
              </span>
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={rightTab === 'chat'}
            className={rightTab === 'chat' ? 'active' : ''}
            onClick={() => setRightTab('chat')}
          >
            <span>Chat</span>
            {unreadChat > 0 && <span className="tab-chat-count">{unreadChat}</span>}
          </button>
        </div>

        {panelErr && (
          <div className="rail-feedback error" role="alert">
            {panelErr}
          </div>
        )}

        {/* AI Notes Tab */}
        {rightTab === 'notes' && (
          <div className="rail-notes-panel">
            <div className="ai-live-status">
              <i className="ai-status-dot" />
              <span>Vynex AI is taking notes</span>
            </div>

            {notes.length === 0 ? (
              <div className="rail-empty-box">
                <strong>No notes yet</strong>
                <p>Add a decision, open question, or action item below.</p>
              </div>
            ) : (
              <div className="ai-notes-list">
                {notes.map((n) => (
                  <article
                    key={n.id}
                    className={`ai-note-card ${n.synced ? 'is-synced' : ''}`}
                  >
                    <div className="ai-note-type-row">
                      <span className="ai-note-type">{n.type}</span>
                      {n.synced && (
                        <span className="ai-note-synced-tag">
                          <CheckIcon size={11} />
                          <span>Task added</span>
                        </span>
                      )}
                    </div>
                    <p>{n.text}</p>
                  </article>
                ))}
              </div>
            )}

            <form className="ai-note-input-form" onSubmit={handleAddNote}>
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Add a note or action…"
                aria-label="Add a meeting note"
                maxLength={300}
                disabled={savingNote}
              />
            </form>

            <button
              type="button"
              className="ai-convert-btn"
              onClick={handleTurnActionsIntoTasks}
              disabled={syncingTasks || notes.length === 0}
            >
              {syncingTasks ? 'Creating tasks…' : 'Turn actions into tasks'}
            </button>

            {tasksSyncedMsg && (
              <div className="rail-feedback success" role="status">
                <span>{tasksSyncedMsg}</span>
                {onOpenTasks && (
                  <button type="button" onClick={onOpenTasks}>
                    View Tasks
                  </button>
                )}
              </div>
            )}
            {tasksSyncedErr && (
              <div className="rail-feedback error" role="alert">
                {tasksSyncedErr}
              </div>
            )}
          </div>
        )}

        {/* People Tab */}
        {rightTab === 'people' && (
          <div className="rail-people-panel">
            {/* Manual Add / Invite Members Control */}
            <div className="people-invite-bar">
              <button
                type="button"
                className="people-invite-toggle"
                onClick={() => {
                  setShowInvitePanel((v) => !v);
                  setInviteNotice('');
                }}
              >
                <UserPlusIcon size={14} />
                <span>{showInvitePanel ? 'Close invite picker' : 'Add members manually'}</span>
              </button>
            </div>

            {showInvitePanel && (
              <div className="rail-invite-drawer">
                <label className="rail-invite-search">
                  <SearchIcon size={13} />
                  <input
                    type="text"
                    placeholder="Search teammates to invite…"
                    value={inviteSearch}
                    onChange={(e) => setInviteSearch(e.target.value)}
                  />
                </label>

                {inviteNotice && (
                  <div className="rail-feedback success" role="status">
                    <span>{inviteNotice}</span>
                  </div>
                )}

                <ul className="rail-invite-list">
                  {inviteDirectory
                    .filter((m) => !participants.some((p) => p.id === m.id))
                    .map((m) => {
                      const alreadyInvited = invitedUsers.some((i) => i.userId === m.id);
                      return (
                        <li key={m.id} className="rail-invite-row">
                          <span className={`people-avatar avatar-${m.tone || 'blue'}`}>
                            {m.initials}
                          </span>
                          <div className="people-meta">
                            <strong>{m.name}</strong>
                            <small>{m.department}</small>
                          </div>
                          <button
                            type="button"
                            className={`rail-invite-btn ${alreadyInvited ? 'invited' : ''}`}
                            disabled={alreadyInvited || inviteBusyId === m.id}
                            onClick={() => handleInviteMember(m)}
                          >
                            {alreadyInvited ? 'Invited' : inviteBusyId === m.id ? '…' : 'Invite'}
                          </button>
                        </li>
                      );
                    })}
                  {inviteDirectory.filter((m) => !participants.some((p) => p.id === m.id)).length === 0 && (
                    <li className="rail-invite-empty">No other teammates available to invite.</li>
                  )}
                </ul>
              </div>
            )}

            {/* Waiting Lobby Approval Queue (Host / Admin only) */}
            {canManage && lobby.length > 0 && (
              <div className="lobby-queue-box">
                <div className="lobby-queue-head">
                  <strong>Waiting to join ({lobby.length})</strong>
                  <small>Needs your permission</small>
                </div>
                <ul className="lobby-queue-list">
                  {lobby.map((req) => (
                    <li key={req.userId} className="lobby-queue-row">
                      <span className={`people-avatar avatar-${req.tone || 'blue'}`}>
                        {req.initials}
                      </span>
                      <div className="people-meta">
                        <strong>{req.name}</strong>
                        <small>Requesting entry</small>
                      </div>
                      <div className="lobby-queue-actions">
                        <button
                          type="button"
                          className="lobby-admit-btn"
                          disabled={lobbyBusyId === req.userId}
                          onClick={() => handleLobbyDecision(req.userId, 'admit')}
                          title="Admit participant"
                        >
                          <CheckIcon size={12} />
                          <span>Admit</span>
                        </button>
                        <button
                          type="button"
                          className="lobby-deny-btn"
                          disabled={lobbyBusyId === req.userId}
                          onClick={() => handleLobbyDecision(req.userId, 'deny')}
                          title="Deny request"
                          aria-label={`Deny ${req.name}`}
                        >
                          <XIcon size={12} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {raisedHands.length > 0 && (
              <div className="people-hand-banner">
                <span className="people-hand-icon">
                  <HandIcon size={15} />
                </span>
                <div>
                  <strong>
                    {raisedHands.length} hand{raisedHands.length > 1 ? 's' : ''} raised
                  </strong>
                  <small>Waiting with a doubt</small>
                </div>
              </div>
            )}

            <ul className="people-list">
              {participants.map((p) => {
                const tileInitials = p.isSelf ? initials : p.initials;
                const isMuted = p.isSelf ? !micOn : !p.micOn;
                return (
                  <li key={p.id} className="people-row">
                    <span className={`people-avatar avatar-${p.isSelf ? 'self' : p.tone || 'blue'}`}>
                      {tileInitials}
                    </span>
                    <div className="people-meta">
                      <strong>
                        {p.isSelf ? 'You' : p.name}
                        {p.role && <em> · {p.role}</em>}
                      </strong>
                      <small>
                        {p.handRaised
                          ? 'Raised hand for a doubt'
                          : isMuted
                          ? 'Muted'
                          : 'Mic on'}
                      </small>
                    </div>
                    <div className="people-actions">
                      {p.handRaised && (p.isSelf || canManage ? (
                        <button
                          type="button"
                          className="people-hand-pill"
                          onClick={() => handleToggleHand(p.id)}
                          title="Lower hand"
                          aria-label={`Lower hand for ${p.isSelf ? 'yourself' : p.name}`}
                        >
                          <HandIcon size={13} />
                        </button>
                      ) : (
                        <span className="people-hand-pill" aria-label="Hand raised">
                          <HandIcon size={13} />
                        </span>
                      ))}
                      <span
                        className={`people-mic-state ${isMuted ? 'muted' : ''}`}
                        aria-label={isMuted ? 'Muted' : 'Mic on'}
                      >
                        {isMuted ? <MicOffIcon size={15} /> : <MicIcon size={15} />}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Invited but not joined yet */}
            {invitedUsers.filter((i) => !participants.some((p) => p.id === i.userId)).length > 0 && (
              <div className="rail-invited-section">
                <div className="rail-invited-head">
                  Invited (
                  {invitedUsers.filter((i) => !participants.some((p) => p.id === i.userId)).length})
                </div>
                <ul className="people-list">
                  {invitedUsers
                    .filter((i) => !participants.some((p) => p.id === i.userId))
                    .map((i) => (
                      <li key={i.userId} className="people-row is-invited-row">
                        <span className={`people-avatar avatar-${i.tone || 'blue'}`}>
                          {i.initials}
                        </span>
                        <div className="people-meta">
                          <strong>{i.name}</strong>
                          <small>Invited · not joined yet</small>
                        </div>
                        {canManage && (
                          <button
                            type="button"
                            className="lobby-deny-btn"
                            disabled={inviteBusyId === i.userId}
                            onClick={() => handleRemoveInvite(i.userId)}
                            title="Remove invite"
                            aria-label={`Remove invite for ${i.name}`}
                          >
                            <XIcon size={12} />
                          </button>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Chat Tab */}
        {rightTab === 'chat' && (
          <div className="rail-chat-panel">
            <div className="chat-messages">
              {chatMessages.length === 0 ? (
                <div className="rail-empty-box">
                  <strong>No chat messages yet</strong>
                  <p>Send a message — it also saves to {meeting?.channel || '#general'}.</p>
                </div>
              ) : (
                chatMessages.map((m) => (
                  <article key={m.id} className="chat-bubble-row">
                    <span className={`people-avatar avatar-${m.tone || 'blue'}`}>
                      {m.initials}
                    </span>
                    <div className="chat-bubble-body">
                      <div className="chat-bubble-head">
                        <strong>{m.author}</strong>
                        {m.hasDoubt && (
                          <span className="chat-hand-tag" title="Hand raised">
                            <HandIcon size={11} />
                          </span>
                        )}
                        <small>{m.time}</small>
                      </div>
                      <p>{m.text}</p>
                    </div>
                  </article>
                ))
              )}
              <div ref={chatEndRef} />
            </div>

            <form className="chat-composer" onSubmit={handleSendChat}>
              <input
                type="text"
                value={chatDraft}
                onChange={(e) => setChatDraft(e.target.value)}
                placeholder="Message meeting chat…"
                aria-label="Message meeting chat"
                maxLength={600}
                disabled={sendingChat}
              />
              <button
                type="submit"
                disabled={!chatDraft.trim() || sendingChat}
                aria-label="Send message"
              >
                <SendIcon size={15} />
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
}
