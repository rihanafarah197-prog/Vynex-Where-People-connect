import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi } from '../../services/api.js';
import { PlusIcon, XIcon } from '../../components/Icons.jsx';

export default function AdminTeams() {
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [visibility, setVisibility] = useState('all');
  const [status, setStatus] = useState('all');
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState({});
  const [employees, setEmployees] = useState([]);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: '', kind: 'team', category: 'project', visibility: 'public', mandatory: false });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [res, empRes] = await Promise.all([
        adminCenterApi.teams({ search, kind, visibility, status }),
        adminCenterApi.employees({ status: 'active', limit: 100 })
      ]);
      setItems(res.items || []);
      setStats(res.stats || {});
      setEmployees(empRes.employees || []);
    } catch (err) {
      setError(err.message);
    }
  }, [search, kind, visibility, status]);

  useEffect(() => {
    const t = setTimeout(load, 150);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const res = await adminCenterApi.createTeam(form);
      setNotice(res.message);
      setShowCreate(false);
      setForm({ name: '', kind: 'team', category: 'project', visibility: 'public', mandatory: false });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAssignOwner(teamId, ownerId) {
    if (!ownerId) return;
    try {
      const res = await adminCenterApi.updateTeam(teamId, { newOwnerId: ownerId });
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleArchive(item) {
    try {
      const res = await adminCenterApi.updateTeam(item._id, { archived: !item.archived });
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(item) {
    if (!window.confirm(`Delete "${item.name}" permanently?`)) return;
    try {
      const res = await adminCenterApi.deleteTeam(item._id);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminLayout search={search} onSearchChange={setSearch}>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Teams & channels</div>
          <h1>Teams & channels</h1>
          <p>Structure, ownership, and visibility. Private channel messages stay hidden from admins.</p>
        </div>
        <button type="button" className="ac-btn primary" onClick={() => setShowCreate(true)}>
          <PlusIcon size={15} />
          <span>Create team or channel</span>
        </button>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span></div>}
      {error && <div className="ac-banner error"><span>{error}</span></div>}

      <section className="ac-kpi-grid">
        <article className="ac-kpi"><span>Teams</span><strong>{stats.teams ?? 0}</strong><small className="muted">Active groups</small></article>
        <article className="ac-kpi"><span>Channels</span><strong>{stats.channels ?? 0}</strong><small className="muted">Public & private</small></article>
        <article className="ac-kpi"><span>Archived</span><strong>{stats.archived ?? 0}</strong><small className="muted">Read-only history</small></article>
        <article className="ac-kpi"><span>Without owner</span><strong>{stats.withoutOwner ?? 0}</strong><small className={stats.withoutOwner > 0 ? 'warn' : ''}>{stats.withoutOwner > 0 ? 'Needs owner' : 'All assigned'}</small></article>
      </section>

      <section className="ac-panel">
        <div className="ac-toolbar">
          <input className="ac-input" placeholder="Search teams and channels…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="ac-select" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="all">Type: All</option>
            <option value="team">Teams</option>
            <option value="channel">Channels</option>
          </select>
          <select className="ac-select" value={visibility} onChange={(e) => setVisibility(e.target.value)}>
            <option value="all">Visibility: All</option>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
          <select className="ac-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="ownerless">Needs owner</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Owners</th>
                <th>Members</th>
                <th>Visibility</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: '#7684a0', padding: 24 }}>No teams or channels yet. Create your first one above.</td></tr>
              ) : (
                items.map((item) => {
                  const needsOwner = !item.archived && (!item.owners || item.owners.length === 0);
                  return (
                    <tr key={item._id}>
                      <td>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: 11.5, color: '#7684a0' }}>
                          {item.kind === 'channel' ? 'Channel' : 'Team'} · {item.category}{item.mandatory ? ' · Mandatory' : ''}
                        </div>
                      </td>
                      <td>
                        {needsOwner ? (
                          <select className="ac-select" defaultValue="" onChange={(e) => handleAssignOwner(item._id, e.target.value)}>
                            <option value="">Assign owner…</option>
                            {employees.map((e) => <option key={e._id} value={e._id}>{e.firstName} {e.lastName}</option>)}
                          </select>
                        ) : (
                          item.owners.map((o) => `${o.firstName || ''} ${o.lastName || ''}`.trim() || o.email).join(', ')
                        )}
                      </td>
                      <td>{item.members?.length || 0}</td>
                      <td><span className={`ac-chip ${item.visibility === 'private' ? 'amber' : 'blue'}`}>{item.visibility}</span></td>
                      <td>
                        <span className={`ac-chip ${item.archived ? 'gray' : needsOwner ? 'red' : 'green'}`}>
                          {item.archived ? 'Archived' : needsOwner ? 'Needs owner' : 'Active'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="ac-btn sm" onClick={() => handleArchive(item)}>
                            {item.archived ? 'Restore' : 'Archive'}
                          </button>
                          <button type="button" className="ac-btn sm danger" onClick={() => handleDelete(item)}>
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showCreate && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h2>Create team or channel</h2>
                <p>Adds a governed space directly in MongoDB.</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setShowCreate(false)}><XIcon size={16} /></button>
            </div>
            <form onSubmit={handleCreate} className="modal-form">
              <label className="ac-field"><span>Name</span><input required placeholder="e.g. Project Atlas or #releases" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <div className="ac-form-grid">
                <label className="ac-field">
                  <span>Type</span>
                  <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                    <option value="team">Team</option>
                    <option value="channel">Channel</option>
                  </select>
                </label>
                <label className="ac-field">
                  <span>Visibility</span>
                  <select value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </label>
              </div>
              <label className="ac-toggle-row">
                <div><strong>Mandatory channel/team</strong><small>Auto-flagged in workspace policies</small></div>
                <input type="checkbox" checked={form.mandatory} onChange={(e) => setForm({ ...form, mandatory: e.target.checked })} />
              </label>
              <div className="modal-actions">
                <button type="button" className="ac-btn" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="ac-btn primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
