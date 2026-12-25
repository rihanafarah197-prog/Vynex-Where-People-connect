import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, clearAuth } from '../services/api.js';
import {
  CheckIcon,
  ClockIcon,
  HomeIcon,
  LogOutIcon,
  RefreshIcon,
  ShieldCheckIcon,
  XIcon
} from '../components/Icons.jsx';

const AVATAR_TONES = ['rose', 'blue', 'green', 'purple', 'amber'];

function inviteState(r) {
  if (!r.invitationExpiresAt) return 'Invitation sent';
  const expires = new Date(r.invitationExpiresAt);
  return expires < new Date() ? 'Invitation expired' : `Invitation valid until ${expires.toLocaleString()}`;
}

export default function AdminAccess() {
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [busyId, setBusyId] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  async function load() {
    setRefreshing(true);
    try {
      const data = await adminApi.listRequests();
      setRequests(data.requests || []);
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function act(id, action) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const result = action === 'approve' ? await adminApi.approve(id) : action === 'resend' ? await adminApi.resend(id) : await adminApi.reject(id);
      setNotice(result.message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  const counts = {
    all: requests.length,
    pending: requests.filter((r) => r.status === 'pending').length,
    approved: requests.filter((r) => r.status === 'approved').length,
    rejected: requests.filter((r) => r.status === 'rejected').length
  };

  const visible = requests.filter((r) => filter === 'all' || r.status === filter);

  function logout() {
    clearAuth();
    navigate('/sign-in');
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link className="dash-brand" to="/home">
          <div className="dash-logo-card">
            <img src="/assets/vynex-icon.png" alt="VYNEX" />
          </div>
          <div className="dash-brand-copy">
            <strong>VYNEX</strong>
            <small>Where work connects</small>
          </div>
        </Link>

        <div className="side-section-label">ADMIN WORKSPACE</div>
        <nav className="workspace-nav">
          <Link className="side-link active" to="/admin/access">
            <span className="nav-icon-wrap">
              <ShieldCheckIcon size={17} />
            </span>
            <span className="nav-label">Access requests</span>
            {counts.pending > 0 && <span className="nav-badge-count">{counts.pending}</span>}
          </Link>
          <Link className="side-link" to="/admin/users">☰ <span>People</span></Link>
          <Link className="side-link" to="/home">
            <span className="nav-icon-wrap">
              <HomeIcon size={17} />
            </span>
            <span className="nav-label">Workspace home</span>
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="profile-mini">
            <span className="profile-avatar">
              AD
              <i className="status-indicator" style={{ background: '#14d49e' }} />
            </span>
            <span className="profile-copy">
              <strong>Workspace admin</strong>
              <small>Administrator</small>
            </span>
          </div>
          <button type="button" className="logout-btn" title="Sign out" onClick={logout} aria-label="Sign out">
            <LogOutIcon size={16} />
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            <Link to="/home">Workspace</Link>
            <span>/</span>
            <strong>Access requests</strong>
          </div>
          <span className="admin-chip">
            <ShieldCheckIcon size={13} />
            <span>SECURE ADMIN AREA</span>
          </span>
        </header>

        <section className="admin-content">
          <div className="dash-eyebrow">PEOPLE & PERMISSIONS</div>
          <div className="admin-title-row">
            <div>
              <h1>Access requests</h1>
              <p>Review people who want to join your VYNEX workspace.</p>
            </div>
            <button
              type="button"
              className={`outline-button refresh-btn ${refreshing ? 'spinning' : ''}`}
              onClick={load}
              disabled={refreshing}
            >
              <RefreshIcon size={15} className="refresh-icon" />
              <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
            </button>
          </div>

          <div className="admin-summary">
            <button
              type="button"
              className={`summary-card ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              <span>All requests</span>
              <strong>{counts.all}</strong>
            </button>
            <button
              type="button"
              className={`summary-card pending ${filter === 'pending' ? 'active' : ''}`}
              onClick={() => setFilter('pending')}
            >
              <span>Awaiting review</span>
              <strong>{counts.pending}</strong>
            </button>
            <button
              type="button"
              className={`summary-card approved ${filter === 'approved' ? 'active' : ''}`}
              onClick={() => setFilter('approved')}
            >
              <span>Approved</span>
              <strong>{counts.approved}</strong>
            </button>
            <button
              type="button"
              className={`summary-card rejected ${filter === 'rejected' ? 'active' : ''}`}
              onClick={() => setFilter('rejected')}
            >
              <span>Rejected</span>
              <strong>{counts.rejected}</strong>
            </button>
          </div>

          {error && (
            <p className="message error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="message" role="status">
              {notice}
            </p>
          )}

          <section className="admin-card">
            <div className="admin-card-head">
              <div>
                <h2>Workspace applicants</h2>
                <p>Approval sends a one-time account setup invitation valid for 48 hours.</p>
              </div>
              <div className="activity-tabs">
                {[
                  ['pending', 'Pending'],
                  ['approved', 'Approved'],
                  ['rejected', 'Rejected'],
                  ['all', 'All']
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    className={filter === val ? 'selected' : ''}
                    onClick={() => setFilter(val)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="empty-state">
                <span className="empty-state-icon">
                  <CheckIcon size={20} />
                </span>
                <strong>No {filter === 'all' ? '' : filter} requests</strong>
                <p>New workspace access requests will appear here automatically.</p>
              </div>
            ) : (
              <div className="request-list">
                {visible.map((r, idx) => (
                  <article
                    className="request-row"
                    key={r._id}
                    style={{ animationDelay: `${idx * 0.04}s` }}
                  >
                    <div className="request-person">
                      <span className={`activity-avatar ${AVATAR_TONES[idx % AVATAR_TONES.length]}`}>
                        {`${r.firstName?.[0] || 'U'}${r.lastName?.[0] || ''}`.toUpperCase()}
                      </span>
                      <div>
                        <strong>
                          {r.firstName} {r.lastName}
                        </strong>
                        <small>{r.email}</small>
                      </div>
                    </div>

                    <div className="request-team">
                      <span className="team-tag">{r.team}</span>
                      <small className="req-time">
                        <ClockIcon size={12} />
                        {new Date(r.createdAt).toLocaleDateString()}
                      </small>
                    </div>

                    <span className={`status-pill ${r.status}`}>
                      {r.registeredAt ? 'Registered' : r.status}
                    </span>

                    <div className="request-actions">
                      {r.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            className="req-btn-approve"
                            disabled={busyId === r._id}
                            onClick={() => act(r._id, 'approve')}
                          >
                            <CheckIcon size={13} />
                            <span>{busyId === r._id ? 'Working…' : 'Approve'}</span>
                          </button>
                          <button
                            type="button"
                            className="req-btn-reject"
                            disabled={busyId === r._id}
                            onClick={() => act(r._id, 'reject')}
                          >
                            <XIcon size={13} />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                      {r.status==='approved' && !r.registeredAt && 
                      <>
                        <span className="muted-small">{inviteState(r)}</span>
                        <button className="outline-button" disabled={busyId===r._id} onClick={()=>act(r._id,'resend')}>{busyId===r._id?'Sending…':'Resend invitation'}</button>
                      </>}
                    </div>

                    {r.note && <p className="request-note">“{r.note}”</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        </section>
      </main>
    </div>
  );
}
