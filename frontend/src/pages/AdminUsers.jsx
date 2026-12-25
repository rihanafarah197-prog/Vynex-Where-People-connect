import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminApi, authApi, clearAuth } from '../services/api.js';

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [meId, setMeId] = useState('');
  const [filter, setFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const navigate = useNavigate();

  async function load() {
    try { const data = await adminApi.listUsers(); setUsers(data.users); setError(''); }
    catch (err) { setError(err.message); }
  }
  useEffect(() => {
    load();
    authApi.me().then(({ user }) => setMeId(user._id)).catch(() => {});
  }, []);

  // Send one change to the server (after an optional "Are you sure?").
  async function change(user, changes, question) {
    if (question && !window.confirm(question)) return;
    setBusyId(user._id); setError(''); setNotice('');
    try {
      const result = await adminApi.updateUser(user._id, changes);
      setNotice(result.message); setEditing(null); await load();
    } catch (err) { setError(err.message); }
    finally { setBusyId(''); }
  }

  const visible = users.filter(u =>
    filter === 'all' ? true :
    filter === 'admin' ? u.role === 'admin' :
    filter === 'active' ? u.isActive : !u.isActive);
  function logout() { clearAuth(); navigate('/sign-in'); }

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <div className="dash-brand"><span className="brand-glyph">✣</span><span><b>VYNEX</b><small>Where work connects</small></span></div>
      <div className="side-section-label">ADMIN WORKSPACE</div>
      <Link className="side-link" to="/admin/access">◈ <span>Access requests</span></Link>
      <Link className="side-link active" to="/admin/users">☰ <span>People</span></Link>
      <Link className="side-link" to="/home">⌂ <span>Workspace home</span></Link>
      <div className="sidebar-bottom"><div className="profile-mini"><span className="profile-avatar">AD</span><span><b>Workspace admin</b><small>Administrator</small></span></div><button onClick={logout}>Sign out ↗</button></div>
    </aside>
    <main className="admin-main">
      <header className="admin-topbar"><span>Workspace administration</span><span className="admin-chip">SECURE ADMIN AREA</span></header>
      <section className="admin-content">
        <div className="dash-eyebrow">PEOPLE & PERMISSIONS</div>
        <div className="admin-title-row"><div><h1>People</h1><p>Everyone who has an account. Change roles or switch access on and off.</p></div><button className="outline-button" onClick={load}>↻ Refresh</button></div>
        <div className="admin-summary">
          <div><span>All people</span><strong>{users.length}</strong></div>
          <div><span>Admins</span><strong>{users.filter(u => u.role === 'admin').length}</strong></div>
          <div><span>Active</span><strong>{users.filter(u => u.isActive).length}</strong></div>
          <div><span>Disabled</span><strong>{users.filter(u => !u.isActive).length}</strong></div>
        </div>
        {error && <p className="message error">{error}</p>}{notice && <p className="message">{notice}</p>}
        <section className="admin-card">
          <div className="admin-card-head"><div><h2>Workspace members</h2><p>Disabled people are signed out immediately and cannot sign in until reactivated.</p></div>
            <select value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Everyone</option><option value="admin">Admins</option><option value="active">Active</option><option value="disabled">Disabled</option></select>
          </div>
          {visible.length === 0 ? <div className="empty-state"><span>✓</span><b>No people to show</b><p>Try a different filter.</p></div> :
            <div className="request-list">{visible.map(u => {
              const isMe = u._id === meId;
              const name = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
              const busy = busyId === u._id;
              return <article className="request-row" key={u._id}>
                <div className="request-person"><span className="request-avatar">{(u.firstName?.[0] || u.email[0]).toUpperCase() + (u.lastName?.[0] || '')}</span><div><b>{name}{isMe && ' (you)'}</b><small>{u.email}</small></div></div>
                <div className="request-team"><b>{u.role === 'admin' ? 'Admin' : 'Member'}</b><small>Joined {new Date(u.createdAt).toLocaleDateString()}</small></div>
                <span className={`status-pill ${u.isActive ? 'approved' : 'rejected'}`}>{u.isActive ? 'Active' : 'Disabled'}</span>
                <div className="request-actions">
                  <button className="outline-button" disabled={busy} onClick={() => setEditing({ _id: u._id, firstName: u.firstName || '', lastName: u.lastName || '', email: u.email })}>Edit</button>
                  {isMe ? <span className="muted-small">This is you</span> : <>
                    {u.role === 'member'
                      ? <button className="outline-button" disabled={busy} onClick={() => change(u, { role: 'admin' }, `Make ${name} an admin? They will be able to approve access requests and manage people.`)}>Make admin</button>
                      : <button className="outline-button" disabled={busy} onClick={() => change(u, { role: 'member' }, `Remove admin access from ${name}?`)}>Make member</button>}
                    {u.isActive
                      ? <button className="outline-button reject-button" disabled={busy} onClick={() => change(u, { isActive: false }, `Deactivate ${name}? They will be signed out and unable to sign in.`)}>Deactivate</button>
                      : <button className="outline-button approve-button" disabled={busy} onClick={() => change(u, { isActive: true })}>Reactivate</button>}
                  </>}
                </div>
                {editing?._id === u._id && <form className="edit-form" onSubmit={e => { e.preventDefault(); const { _id, ...details } = editing; change(u, details, details.email !== u.email ? `Change the sign-in email to ${details.email}?` : ''); }}>
                  {[['firstName', 'First name'], ['lastName', 'Last name'], ['email', 'Email']].map(([key, label]) => <label key={key}>{label}<input type={key === 'email' ? 'email' : 'text'} required={key !== 'lastName'} value={editing[key]} onChange={e => setEditing({ ...editing, [key]: e.target.value })} /></label>)}
                  <button className="outline-button approve-button" disabled={busy}>Save changes</button>
                  <button type="button" className="outline-button" onClick={() => setEditing(null)}>Cancel</button>
                </form>}
              </article>;
            })}</div>}
        </section>
      </section>
    </main>
  </div>;
}