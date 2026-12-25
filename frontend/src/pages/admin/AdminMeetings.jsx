import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi } from '../../services/api.js';
import { HandIcon, LockIcon } from '../../components/Icons.jsx';

export default function AdminMeetings() {
  const [data, setData] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [res, empRes] = await Promise.all([
        adminCenterApi.meetings(),
        adminCenterApi.employees({ status: 'active', limit: 100 })
      ]);
      setData(res);
      setEmployees(empRes.employees || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleLock(m) {
    try {
      await adminCenterApi.updateMeetingPolicy(m.slug, { requiresApproval: !m.requiresApproval });
      setNotice(`${m.title} lobby is now ${!m.requiresApproval ? 'locked (approval required)' : 'open'}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function transferHost(m, newHostId) {
    if (!newHostId) return;
    try {
      await adminCenterApi.updateMeetingPolicy(m.slug, { newHostId });
      setNotice(`Transferred host for "${m.title}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function endForEveryone(m) {
    if (!window.confirm(`End "${m.title}" for all participants?`)) return;
    try {
      const res = await adminCenterApi.endMeeting(m.slug);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const stats = data?.stats || {};
  const policy = data?.policy || {};
  const meetings = data?.meetings || [];

  return (
    <AdminLayout>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Meetings</div>
          <h1>Meetings</h1>
          <p>Live meetings, lobby locking, host fallbacks, and platform meeting policy.</p>
        </div>
        <button type="button" className="ac-btn" onClick={load}>Refresh</button>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span></div>}
      {error && <div className="ac-banner error"><span>{error}</span></div>}

      <section className="ac-kpi-grid">
        <article className="ac-kpi"><span>Live meetings</span><strong>{stats.liveMeetings ?? 0}</strong><small>{stats.peopleInMeetings ?? 0} people connected</small></article>
        <article className="ac-kpi"><span>Largest meeting</span><strong>{stats.largestMeeting ?? 0}</strong><small className="muted">of {stats.capacity ?? 100} allowed</small></article>
        <article className="ac-kpi"><span>Raised hands</span><strong>{stats.totalRaisedHands ?? 0}</strong><small className={stats.totalRaisedHands > 0 ? 'warn' : 'muted'}>Active doubts</small></article>
        <article className="ac-kpi"><span>Lobby default</span><strong>{policy.waitingRoomDefault ? 'ON' : 'OFF'}</strong><small className="muted">Permission gate</small></article>
      </section>

      <section className="ac-grid-2">
        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Live & scheduled rooms</h2>
              <p>Host transfers, lobby locks, and forced ends are logged to the audit trail.</p>
            </div>
          </div>
          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Meeting</th>
                  <th>Host</th>
                  <th>People</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {meetings.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#7684a0', padding: 24 }}>No meetings found yet.</td></tr>
                ) : (
                  meetings.map((m) => (
                    <tr key={m.slug}>
                      <td>
                        <strong>{m.title}</strong>
                        <div style={{ fontSize: 11.5, color: '#7684a0', display: 'flex', gap: 6, alignItems: 'center', marginTop: 2 }}>
                          <span>{m.channel} · {m.slug}</span>
                          {m.raisedHandsCount > 0 && (
                            <span className="ac-chip amber"><HandIcon size={10} /> {m.raisedHandsCount}</span>
                          )}
                          {m.requiresApproval && (
                            <span className="ac-chip blue"><LockIcon size={10} /> Lobby</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {m.status === 'live' ? (
                          <select className="ac-select" value={m.hostId} onChange={(e) => transferHost(m, e.target.value)}>
                            {!employees.some((e) => e._id === m.hostId) && (
                              <option value={m.hostId}>{m.hostName}</option>
                            )}
                            {employees.map((e) => (
                              <option key={e._id} value={e._id}>
                                {e.firstName} {e.lastName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          m.hostName
                        )}
                      </td>
                      <td>{m.participantCount} / {m.maxParticipants}</td>
                      <td>
                        <span className={`ac-chip ${m.status === 'live' ? 'green' : m.status === 'scheduled' ? 'blue' : 'gray'}`}>
                          {m.status}
                        </span>
                      </td>
                      <td>
                        {m.status !== 'ended' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button type="button" className="ac-btn sm" onClick={() => toggleLock(m)}>
                              {m.requiresApproval ? 'Unlock lobby' : 'Lock lobby'}
                            </button>
                            <button type="button" className="ac-btn sm danger" onClick={() => endForEveryone(m)}>
                              End
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Meeting policy</h2>
              <p>Managed in Platform settings</p>
            </div>
          </div>
          <div className="ac-kv-list">
            <div className="ac-kv-row"><span>Capacity</span><strong>{policy.meetingCapacity ?? 100} participants</strong></div>
            <div className="ac-kv-row"><span>Waiting room (lobby)</span><strong>{policy.waitingRoomDefault ? 'Enabled' : 'Disabled'}</strong></div>
            <div className="ac-kv-row"><span>Join muted by default</span><strong>{policy.joinMutedDefault ? 'Yes' : 'No'}</strong></div>
            <div className="ac-kv-row"><span>Screen sharing</span><strong>{policy.screenShareMode === 'multiple' ? 'Multiple presenters' : 'One presenter'}</strong></div>
            <div className="ac-kv-row"><span>Reconnect window</span><strong>{policy.reconnectWindowSec ?? 60}s</strong></div>
          </div>
        </article>
      </section>
    </AdminLayout>
  );
}
