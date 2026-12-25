import { useEffect, useState } from 'react';
import { meetingApi } from '../services/api.js';
import { CheckIcon, LockIcon, SearchIcon, UserPlusIcon, VideoIcon, XIcon } from './Icons.jsx';

const CHANNEL_OPTIONS = ['#product-launch', '#design-critique', '#eng-platform', '#general'];

export default function CreateMeetingModal({ onClose, onCreated }) {
  const [title, setTitle] = useState('');
  const [channel, setChannel] = useState('#product-launch');
  const [mode, setMode] = useState('live'); // live | scheduled
  const [scheduledFor, setScheduledFor] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(true);

  // Manual member invites picker
  const [memberSearch, setMemberSearch] = useState('');
  const [directory, setDirectory] = useState([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      setLoadingMembers(true);
      meetingApi
        .directory(memberSearch.trim(), ctrl.signal)
        .then((res) => {
          setDirectory((res.members || []).filter((m) => !m.isSelf));
        })
        .catch(() => {})
        .finally(() => setLoadingMembers(false));
    }, 150);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [memberSearch]);

  function toggleMember(member) {
    setSelectedMembers((prev) =>
      prev.some((m) => m.id === member.id)
        ? prev.filter((m) => m.id !== member.id)
        : [...prev, member]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Please enter a meeting title.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await meetingApi.create({
        title: trimmed,
        channel,
        status: mode,
        scheduledFor: mode === 'scheduled' && scheduledFor ? scheduledFor : undefined,
        requiresApproval,
        invitedUserIds: selectedMembers.map((m) => m.id)
      });
      onCreated(res.meeting, mode);
    } catch (err) {
      setError(err.message || 'Could not create meeting.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="create-meeting-title">
      <div className="modal-card modal-card-wide">
        <div className="modal-head">
          <div className="modal-title-wrap">
            <span className="modal-icon-badge">
              <VideoIcon size={18} />
            </span>
            <div>
              <h2 id="create-meeting-title">Start or schedule a meeting</h2>
              <p>Creates a live MongoDB room and lets you invite members manually.</p>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            <XIcon size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-form">
          <label className="modal-field">
            <span>Meeting title</span>
            <input
              type="text"
              placeholder="e.g. Q4 Sprint Planning"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              required
              autoFocus
            />
          </label>

          <label className="modal-field">
            <span>Channel</span>
            <select value={channel} onChange={(e) => setChannel(e.target.value)}>
              {CHANNEL_OPTIONS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </label>

          <div className="modal-mode-row" role="radiogroup" aria-label="Meeting timing">
            <button
              type="button"
              className={mode === 'live' ? 'active' : ''}
              onClick={() => setMode('live')}
            >
              Start live now
            </button>
            <button
              type="button"
              className={mode === 'scheduled' ? 'active' : ''}
              onClick={() => setMode('scheduled')}
            >
              Schedule for later
            </button>
          </div>

          {mode === 'scheduled' && (
            <label className="modal-field">
              <span>Date & time</span>
              <input
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                required
              />
            </label>
          )}

          {/* Manual Member Invite Picker */}
          <div className="invite-picker-box">
            <div className="invite-picker-head">
              <strong>
                <UserPlusIcon size={14} /> Add members manually
              </strong>
              <small>{selectedMembers.length} selected</small>
            </div>

            {selectedMembers.length > 0 && (
              <div className="invite-chips-row">
                {selectedMembers.map((m) => (
                  <span key={m.id} className="invite-chip">
                    <span>{m.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleMember(m)}
                      aria-label={`Remove ${m.name}`}
                    >
                      <XIcon size={11} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <label className="invite-search-input">
              <SearchIcon size={14} />
              <input
                type="text"
                placeholder="Search teammates by name, email, or department…"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
              />
            </label>

            <div className="invite-results-list">
              {loadingMembers && directory.length === 0 ? (
                <div className="invite-empty">Loading workspace members…</div>
              ) : directory.length === 0 ? (
                <div className="invite-empty">No other active members found.</div>
              ) : (
                directory.map((m) => {
                  const picked = selectedMembers.some((s) => s.id === m.id);
                  return (
                    <button
                      type="button"
                      key={m.id}
                      className={`invite-member-row ${picked ? 'selected' : ''}`}
                      onClick={() => toggleMember(m)}
                    >
                      <span className={`people-avatar avatar-${m.tone || 'blue'}`}>
                        {m.initials}
                      </span>
                      <div className="invite-member-meta">
                        <strong>{m.name}</strong>
                        <small>{m.email} · {m.department}</small>
                      </div>
                      <span className={`invite-check ${picked ? 'on' : ''}`}>
                        {picked && <CheckIcon size={12} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <label className="modal-checkbox">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
            />
            <span>
              <strong>
                <LockIcon size={13} /> Require host permission lobby
              </strong>
              <small>Guests must wait for approval before entering or re-entering the room.</small>
            </span>
          </label>

          {error && (
            <div className="dashboard-alert" role="alert">
              <span>{error}</span>
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="modal-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="modal-btn-primary" disabled={busy}>
              {busy
                ? 'Creating…'
                : mode === 'live'
                ? 'Continue to permission lobby'
                : `Schedule${selectedMembers.length ? ` & invite ${selectedMembers.length}` : ' meeting'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
