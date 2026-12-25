import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi, authApi } from '../../services/api.js';

function resultChipClass(result) {
  if (result === 'Success') return 'green';
  if (result === 'Denied' || result === 'Failed') return 'red';
  if (result === 'Pending' || result === 'Flagged') return 'amber';
  if (result === 'In progress') return 'blue';
  return 'gray';
}

export default function AdminOverview() {
  const [data, setData] = useState(null);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const ctrl = new AbortController();
    authApi.me().then((r) => setUser(r.user)).catch(() => {});
    adminCenterApi
      .overview(ctrl.signal)
      .then(setData)
      .catch((e) => {
        if (e?.name !== 'AbortError') setError(e.message);
      });
    return () => ctrl.abort();
  }, []);

  const m = data?.metrics || {};
  const health = data?.systemHealth || {};
  const attention = data?.needsAttention || [];
  const logs = data?.recentActivity || [];
  const firstName = user?.firstName || 'Admin';
  const dateLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long'
  });

  return (
    <AdminLayout>
      {error && (
        <div className="ac-banner error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <section className="ac-hero">
        <div>
          <small>{dateLabel} · Admin Center</small>
          <h1>Good evening, {firstName}</h1>
          <p>
            {attention.length > 0
              ? `${attention.length} item${attention.length === 1 ? '' : 's'} need attention across your workspace governance.`
              : 'All employee accounts, spaces, and live meetings are healthy.'}
          </p>
        </div>
        <div className="ac-hero-pills">
          <div className="ac-hero-pill">
            {m.activeEmployees ?? '—'} active accounts · role-separated console
          </div>
          <div className="ac-hero-pill">
            {m.liveMeetings ?? 0} live meetings · {m.peopleInMeetings ?? 0} connected now
          </div>
        </div>
      </section>

      <section className="ac-kpi-grid">
        <article className="ac-kpi">
          <span>Active employees</span>
          <strong>{m.activeEmployees ?? '—'}</strong>
          <small>{m.pendingAccessRequests ?? 0} pending access requests</small>
        </article>
        <article className="ac-kpi">
          <span>Live meetings</span>
          <strong>{m.liveMeetings ?? '—'}</strong>
          <small>{m.peopleInMeetings ?? 0} people in rooms right now</small>
        </article>
        <article className="ac-kpi">
          <span>Deactivated (30 days)</span>
          <strong>{m.deactivated30d ?? '—'}</strong>
          <small className="muted">Target removal &lt; 1 min</small>
        </article>
        <article className="ac-kpi">
          <span>Spaces without owner</span>
          <strong>{m.spacesWithoutOwner ?? '—'}</strong>
          <small className={m.spacesWithoutOwner > 0 ? 'warn' : ''}>
            {m.spacesWithoutOwner > 0 ? 'Needs reassignment' : 'All spaces owned'}
          </small>
        </article>
      </section>

      <section className="ac-grid-2">
        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Needs your attention</h2>
              <p>{attention.length} open item{attention.length === 1 ? '' : 's'}</p>
            </div>
            <Link className="ac-btn sm" to="/admin/approvals">
              Open approvals
            </Link>
          </div>
          {attention.length === 0 ? (
            <div className="ac-banner success">
              <span>Everything is caught up — no urgent governance actions right now.</span>
            </div>
          ) : (
            <div className="ac-kv-list">
              {attention.map((item) => (
                <div className="ac-attention-row" key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.detail}</p>
                  </div>
                  <Link className="ac-btn sm primary" to={item.to}>
                    {item.actionLabel}
                  </Link>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Access & system health</h2>
              <p>Live platform & security snapshot</p>
            </div>
          </div>
          <div className="ac-kv-list">
            <div className="ac-kv-row">
              <span>Database</span>
              <strong>{health.dbConnected ? 'MongoDB connected' : 'Unavailable'}</strong>
            </div>
            <div className="ac-kv-row">
              <span>Worker PID / Uptime</span>
              <strong>
                {health.pid || '—'} · {Math.floor((health.uptimeSec || 0) / 60)} min
              </strong>
            </div>
            <div className="ac-kv-row">
              <span>Max file size</span>
              <strong>{health.maxFileSizeMb ?? 25} MB</strong>
            </div>
            <div className="ac-kv-row">
              <span>Meeting capacity</span>
              <strong>{health.meetingCapacity ?? 100} participants</strong>
            </div>
            <div className="ac-kv-row">
              <span>Waiting lobby default</span>
              <strong>{health.waitingRoomDefault ? 'Required' : 'Open'}</strong>
            </div>
            <div className="ac-kv-row">
              <span>Screen share mode</span>
              <strong>{health.screenShareMode === 'multiple' ? 'Multiple presenters' : 'One presenter'}</strong>
            </div>
          </div>
        </article>
      </section>

      <section className="ac-panel">
        <div className="ac-panel-head">
          <div>
            <h2>Recent admin activity</h2>
            <p>Every action records actor, target, time, and tamper-evident hash.</p>
          </div>
          <Link className="ac-btn sm" to="/admin/audit">
            Open audit log
          </Link>
        </div>

        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead>
              <tr>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Result</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', color: '#7684a0', padding: 24 }}>
                    No audit events yet. Admin changes will appear here automatically.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log._id}>
                    <td><strong>{log.actorName}</strong></td>
                    <td><span className="ac-chip gray">{log.action}</span></td>
                    <td>{log.target}</td>
                    <td><span className={`ac-chip ${resultChipClass(log.result)}`}>{log.result}</span></td>
                    <td>{new Date(log.createdAt).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
