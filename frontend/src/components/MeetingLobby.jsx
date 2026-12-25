import { useEffect, useRef, useState } from 'react';
import { meetingApi } from '../services/api.js';
import {
  ArrowLeftIcon,
  ClockIcon,
  HandIcon,
  LockIcon,
  MicIcon,
  MicOffIcon,
  ShieldCheckIcon,
  VideoIcon,
  VideoOffIcon
} from './Icons.jsx';

export default function MeetingLobby({
  meeting,
  user,
  initials = 'VX',
  onAdmitted,
  onCancel
}) {
  const [previewInfo, setPreviewInfo] = useState(meeting);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [mediaPermission, setMediaPermission] = useState('skipped'); // granted | audio-only | video-only | denied | skipped
  const [permissionNote, setPermissionNote] = useState(
    'Review your microphone and camera settings before entering this meeting.'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accessState, setAccessState] = useState(meeting?.accessState || 'not-joined');

  const streamRef = useRef(null);
  const videoRef = useRef(null);

  const userName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
    : 'You';

  const canBypassLobby =
    Boolean(previewInfo?.isHost) || user?.role === 'admin' || !previewInfo?.requiresApproval;

  function stopStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  // Stop local preview stream on unmount
  useEffect(() => {
    return () => stopStream();
  }, []);

  // Refresh latest meeting preview when lobby opens
  useEffect(() => {
    if (!meeting?.slug) return;
    const ctrl = new AbortController();
    meetingApi
      .get(meeting.slug, ctrl.signal)
      .then((res) => {
        if (!res?.meeting) return;
        setPreviewInfo(res.meeting);
        setAccessState(res.meeting.accessState || 'not-joined');
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [meeting?.slug]);

  // Poll cleanly while waiting for host approval (pauses when tab is hidden)
  useEffect(() => {
    if (accessState !== 'pending' || !previewInfo?.slug) return;
    let active = true;
    const ctrl = new AbortController();

    async function checkStatus() {
      if (document.hidden || !active) return;
      try {
        const res = await meetingApi.get(previewInfo.slug, ctrl.signal);
        if (!active || !res?.meeting) return;
        setPreviewInfo(res.meeting);
        setAccessState(res.meeting.accessState);
        if (res.meeting.accessState === 'admitted') {
          stopStream();
          onAdmitted(res.meeting, { micOn, cameraOn, mediaPermission });
        }
      } catch {
        // Retry on next tick
      }
    }

    const id = setInterval(checkStatus, 2500);
    return () => {
      active = false;
      ctrl.abort();
      clearInterval(id);
    };
  }, [accessState, previewInfo?.slug, micOn, cameraOn, mediaPermission, onAdmitted]);

  // Sync video element when camera toggled
  useEffect(() => {
    const stream = streamRef.current;
    if (stream) {
      stream.getVideoTracks().forEach((t) => {
        t.enabled = cameraOn;
      });
      stream.getAudioTracks().forEach((t) => {
        t.enabled = micOn;
      });
    }
    if (videoRef.current) {
      videoRef.current.srcObject = cameraOn && stream?.getVideoTracks().length ? stream : null;
    }
  }, [cameraOn, micOn, mediaPermission]);

  async function requestDevicePermissions() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaPermission('denied');
      setPermissionNote('This browser does not support camera/microphone preview. You can still join.');
      return;
    }

    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
      streamRef.current = stream;
      setMicOn(true);
      setCameraOn(true);
      setMediaPermission('granted');
      setPermissionNote('Camera and microphone permissions granted.');
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch {
      // Fallback: try audio-only
      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        streamRef.current = audioStream;
        setMicOn(true);
        setCameraOn(false);
        setMediaPermission('audio-only');
        setPermissionNote('Microphone allowed. Camera unavailable or blocked.');
      } catch {
        setMicOn(false);
        setCameraOn(false);
        setMediaPermission('denied');
        setPermissionNote(
          'Camera and microphone permission denied. Allow access in browser settings or join muted.'
        );
      }
    }
  }

  async function handleJoin() {
    if (!previewInfo?.slug || busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await meetingApi.requestJoin(previewInfo.slug, {
        micOn,
        cameraOn,
        mediaPermission
      });
      if (res.accessState === 'admitted') {
        stopStream();
        onAdmitted(res.meeting, { micOn, cameraOn, mediaPermission });
      } else {
        setPreviewInfo(res.meeting);
        setAccessState('pending');
      }
    } catch (err) {
      setError(err.message || 'Could not request access to this meeting.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelLobby() {
    stopStream();
    if (accessState === 'pending' && previewInfo?.slug) {
      meetingApi.leave(previewInfo.slug).catch(() => {});
    }
    onCancel();
  }

  const hasVideoPreview =
    cameraOn && (mediaPermission === 'granted' || mediaPermission === 'video-only');

  return (
    <section className="lobby-shell" aria-label="Meeting permission lobby">
      <div className="lobby-card">
        <button type="button" className="lobby-back-btn" onClick={handleCancelLobby}>
          <ArrowLeftIcon size={15} />
          <span>Back to Home</span>
        </button>

        <div className="lobby-grid">
          {/* Left: Device preview & media permissions */}
          <div className="lobby-preview-col">
            <div className="lobby-preview-box">
              {hasVideoPreview ? (
                <video ref={videoRef} autoPlay muted playsInline className="lobby-video" />
              ) : (
                <div className="lobby-avatar-fallback">
                  <span className="tile-avatar avatar-self">{initials}</span>
                  <small>
                    {mediaPermission === 'denied'
                      ? 'Camera permission blocked'
                      : !cameraOn
                      ? 'Camera is off'
                      : userName}
                  </small>
                </div>
              )}

              <div className="lobby-perm-pill">
                <ShieldCheckIcon size={13} />
                <span>
                  {mediaPermission === 'granted'
                    ? 'Mic & Cam allowed'
                    : mediaPermission === 'audio-only'
                    ? 'Mic allowed'
                    : mediaPermission === 'denied'
                    ? 'Permissions blocked'
                    : 'Permission check'}
                </span>
              </div>

              <div className="lobby-media-controls">
                <button
                  type="button"
                  className={`ctrl-btn ${!micOn ? 'is-off' : ''}`}
                  onClick={() => setMicOn((v) => !v)}
                  title={micOn ? 'Mute microphone before joining' : 'Unmute microphone before joining'}
                  aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
                >
                  {micOn ? <MicIcon size={18} /> : <MicOffIcon size={18} />}
                </button>
                <button
                  type="button"
                  className={`ctrl-btn ${!cameraOn ? 'is-off' : ''}`}
                  onClick={() => setCameraOn((v) => !v)}
                  title={cameraOn ? 'Turn off camera before joining' : 'Turn on camera before joining'}
                  aria-label={cameraOn ? 'Turn off camera' : 'Turn on camera'}
                >
                  {cameraOn ? <VideoIcon size={18} /> : <VideoOffIcon size={18} />}
                </button>
              </div>
            </div>

            <button
              type="button"
              className="lobby-device-btn"
              onClick={requestDevicePermissions}
            >
              <ShieldCheckIcon size={15} />
              <span>
                {mediaPermission === 'granted'
                  ? 'Re-check microphone & camera'
                  : 'Allow microphone & camera'}
              </span>
            </button>
            <p className="lobby-perm-note">{permissionNote}</p>
          </div>

          {/* Right: Meeting info & join / waiting approval state */}
          <div className="lobby-info-col">
            <div className="lobby-eyebrow">
              <LockIcon size={13} />
              <span>
                {previewInfo?.requiresApproval
                  ? 'Host permission required'
                  : 'Ready to join'}
              </span>
            </div>

            <h1>{previewInfo?.title || 'Meeting room'}</h1>
            <p className="lobby-subtitle">
              {previewInfo?.channel || '#general'} · hosted by {previewInfo?.hostName || 'Host'}
            </p>

            <div className="lobby-stats-row">
              <span className="lobby-stat-chip">
                {previewInfo?.participantCount || 0} in room
              </span>
              {(previewInfo?.raisedHandsCount || 0) > 0 && (
                <span className="lobby-stat-chip hand">
                  <HandIcon size={12} />
                  <span>
                    {previewInfo.raisedHandsCount} hand{previewInfo.raisedHandsCount > 1 ? 's' : ''} raised
                  </span>
                </span>
              )}
              {previewInfo?.status === 'scheduled' && (
                <span className="lobby-stat-chip">
                  <ClockIcon size={12} />
                  <span>Scheduled</span>
                </span>
              )}
            </div>

            {error && (
              <div className="rail-feedback error" role="alert">
                {error}
              </div>
            )}

            {accessState === 'pending' ? (
              <div className="lobby-waiting-box" role="status">
                <span className="loader small" />
                <div>
                  <strong>Waiting for host permission…</strong>
                  <p>
                    {previewInfo?.hostName || 'The host'} will let you in shortly. You’ll enter the
                    room automatically once approved.
                  </p>
                </div>
              </div>
            ) : accessState === 'denied' ? (
              <div className="lobby-denied-box" role="alert">
                <strong>Join request declined</strong>
                <p>The host declined your previous request. You can try requesting again or return home.</p>
                <button
                  type="button"
                  className="lobby-join-btn"
                  onClick={handleJoin}
                  disabled={busy}
                >
                  {busy ? 'Sending request…' : 'Request permission again'}
                </button>
              </div>
            ) : (
              <>
                <div className="lobby-policy-note">
                  {canBypassLobby
                    ? 'Confirm your audio and video preferences below before re-entering the room.'
                    : 'This meeting uses a waiting lobby. Asking to join notifies the host to admit you.'}
                </div>

                <button
                  type="button"
                  className="lobby-join-btn"
                  onClick={handleJoin}
                  disabled={busy || previewInfo?.status === 'ended'}
                >
                  {busy
                    ? 'Please wait…'
                    : previewInfo?.status === 'ended'
                    ? 'Meeting ended'
                    : canBypassLobby
                    ? 'Allow & Join meeting'
                    : 'Request permission to join'}
                </button>
              </>
            )}

            <button type="button" className="lobby-cancel-link" onClick={handleCancelLobby}>
              Cancel and return to Home
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
