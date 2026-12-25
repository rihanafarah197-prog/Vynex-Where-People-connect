import { useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi } from '../../services/api.js';
import { LockIcon } from '../../components/Icons.jsx';

export default function AdminSettings() {
  const [original, setOriginal] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminCenterApi
      .settings()
      .then((res) => {
        setOriginal(res.settings);
        setDraft(res.settings);
      })
      .catch((err) => setError(err.message));
  }, []);

  const changedKeys =
    original && draft
      ? Object.keys(draft).filter(
          (k) => !['_id', '__v', 'key', 'createdAt', 'updatedAt', 'updatedBy'].includes(k) && String(draft[k]) !== String(original[k])
        )
      : [];

  async function handleSave() {
    if (!changedKeys.length) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const payload = {};
      changedKeys.forEach((k) => { payload[k] = draft[k]; });
      const res = await adminCenterApi.saveSettings(payload);
      setOriginal(res.settings);
      setDraft(res.settings);
      setNotice(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminLayout>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Platform settings</div>
          <h1>Platform settings</h1>
          <p>Workspace rules you manage. Security & SSO policy are shown read-only.</p>
        </div>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span></div>}
      {error && <div className="ac-banner error"><span>{error}</span></div>}

      {draft && (
        <>
          <section className="ac-grid-even">
            <article className="ac-panel">
              <div className="ac-panel-head">
                <div><h2>Files</h2><p>Upload limits and download protection</p></div>
              </div>
              <label className="ac-field">
                <span>Max file size (MB)</span>
                <input type="number" min={1} max={500} value={draft.maxFileSizeMb} onChange={(e) => setDraft({ ...draft, maxFileSizeMb: Number(e.target.value) })} />
              </label>
              <label className="ac-field">
                <span>Allowed file types</span>
                <input value={draft.allowedFileTypes} onChange={(e) => setDraft({ ...draft, allowedFileTypes: e.target.value })} />
              </label>
              <label className="ac-field">
                <span>Signed download link expiry (minutes)</span>
                <input type="number" min={1} max={1440} value={draft.signedUrlExpiryMin} onChange={(e) => setDraft({ ...draft, signedUrlExpiryMin: Number(e.target.value) })} />
              </label>
              <label className="ac-toggle-row">
                <div><strong>Malware scanning</strong><small>Required before downloads</small></div>
                <input type="checkbox" checked={Boolean(draft.malwareScan)} onChange={(e) => setDraft({ ...draft, malwareScan: e.target.checked })} />
              </label>
            </article>

            <article className="ac-panel">
              <div className="ac-panel-head">
                <div><h2>Messaging & channels</h2><p>Workspace communication defaults</p></div>
              </div>
              <label className="ac-field">
                <span>Edit / delete message window (minutes)</span>
                <input type="number" min={1} max={1440} value={draft.editDeleteWindowMin} onChange={(e) => setDraft({ ...draft, editDeleteWindowMin: Number(e.target.value) })} />
              </label>
              <label className="ac-field">
                <span>Mandatory channels</span>
                <input value={draft.mandatoryChannels} onChange={(e) => setDraft({ ...draft, mandatoryChannels: e.target.value })} />
              </label>
              <label className="ac-toggle-row">
                <div><strong>Warn before forwarding from private spaces</strong><small>Protects confidential channels</small></div>
                <input type="checkbox" checked={Boolean(draft.warnForwardPrivate)} onChange={(e) => setDraft({ ...draft, warnForwardPrivate: e.target.checked })} />
              </label>
              <label className="ac-toggle-row">
                <div><strong>Restrict @channel in large rooms</strong><small>Owners only above 50 members</small></div>
                <input type="checkbox" checked={Boolean(draft.atChannelOwnersOnly)} onChange={(e) => setDraft({ ...draft, atChannelOwnersOnly: e.target.checked })} />
              </label>
            </article>

            <article className="ac-panel">
              <div className="ac-panel-head">
                <div><h2>Meetings & screen sharing</h2><p>Defaults for new live rooms</p></div>
              </div>
              <div className="ac-form-grid">
                <label className="ac-field">
                  <span>Room capacity</span>
                  <input type="number" min={2} max={10000} value={draft.meetingCapacity} onChange={(e) => setDraft({ ...draft, meetingCapacity: Number(e.target.value) })} />
                </label>
                <label className="ac-field">
                  <span>Reconnect window (sec)</span>
                  <input type="number" min={15} max={600} value={draft.reconnectWindowSec} onChange={(e) => setDraft({ ...draft, reconnectWindowSec: Number(e.target.value) })} />
                </label>
              </div>
              <label className="ac-field">
                <span>Screen sharing mode</span>
                <select value={draft.screenShareMode} onChange={(e) => setDraft({ ...draft, screenShareMode: e.target.value })}>
                  <option value="one">One presenter at a time</option>
                  <option value="multiple">Multiple presenters allowed</option>
                </select>
              </label>
              <label className="ac-toggle-row">
                <div><strong>Require waiting room lobby by default</strong><small>Hosts approve guests before entry</small></div>
                <input type="checkbox" checked={Boolean(draft.waitingRoomDefault)} onChange={(e) => setDraft({ ...draft, waitingRoomDefault: e.target.checked })} />
              </label>
              <label className="ac-toggle-row">
                <div><strong>Join muted by default</strong><small>Recommended for large rooms</small></div>
                <input type="checkbox" checked={Boolean(draft.joinMutedDefault)} onChange={(e) => setDraft({ ...draft, joinMutedDefault: e.target.checked })} />
              </label>
            </article>

            <article className="ac-panel">
              <div className="ac-panel-head">
                <div><h2>Identity, sessions & retention</h2><p>Owned by IT / Security (read-only)</p></div>
                <span className="ac-chip gray"><LockIcon size={11} /> IT / Security</span>
              </div>
              <div className="ac-kv-list">
                <div className="ac-kv-row"><span>Single sign-on</span><strong>OIDC / Azure AD</strong></div>
                <div className="ac-kv-row"><span>Multi-factor auth</span><strong>Enforced by identity provider</strong></div>
                <div className="ac-kv-row"><span>Idle timeout / max session</span><strong>30 min / 12 h</strong></div>
                <div className="ac-kv-row"><span>Encryption</span><strong>TLS 1.2+ · SRTP / DTLS media</strong></div>
                <div className="ac-kv-row"><span>Audit log retention</span><strong>Tamper-evident SHA-256 chain</strong></div>
              </div>
            </article>
          </section>

          {changedKeys.length > 0 && (
            <div className="ac-save-bar">
              <span>
                <strong>{changedKeys.length} unsaved change{changedKeys.length === 1 ? '' : 's'}</strong> · will be logged as <code>SETTING_CHANGED</code>
              </span>
              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="ac-btn sm" onClick={() => setDraft(original)}>Discard</button>
                <button type="button" className="ac-btn sm primary" disabled={saving} onClick={handleSave}>
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </AdminLayout>
  );
}
