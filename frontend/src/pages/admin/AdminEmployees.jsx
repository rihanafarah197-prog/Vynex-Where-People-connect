import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi } from '../../services/api.js';
import { CheckIcon, PlusIcon, XIcon } from '../../components/Icons.jsx';

export default function AdminEmployees() {
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('all');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [departments, setDepartments] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [selectedIds, setSelectedIds] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Modals
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    department: 'Engineering',
    jobTitle: '',
    location: '',
    role: 'member'
  });

  // A03 Deactivate flow
  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivatePreview, setDeactivatePreview] = useState(null);
  const [deactivateReason, setDeactivateReason] = useState('');
  const [newOwnerId, setNewOwnerId] = useState('');
  const [deactivateSteps, setDeactivateSteps] = useState([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await adminCenterApi.employees({ search, department, role, status, page, limit: 10 });
      setRows(res.employees || []);
      setCounts(res.counts || {});
      setDepartments(res.departments || []);
      setPagination(res.pagination || { page: 1, pages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    }
  }, [search, department, role, status, page]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  async function handleAddSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminCenterApi.createEmployee(addForm);
      setShowAdd(false);
      setAddForm({
        firstName: '',
        lastName: '',
        email: '',
        password: '',
        department: 'Engineering',
        jobTitle: '',
        location: '',
        role: 'member'
      });
      setNotice('Employee account created and logged to audit trail.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function openDeactivate(emp) {
    setDeactivateTarget(emp);
    setDeactivateSteps([]);
    setDeactivateReason('');
    setNewOwnerId('');
    setError('');
    try {
      const preview = await adminCenterApi.deactivationPreview(emp._id);
      setDeactivatePreview(preview);
    } catch (err) {
      setError(err.message);
    }
  }

  async function confirmDeactivate(e) {
    e.preventDefault();
    if (!deactivateTarget) return;
    setBusy(true);
    setError('');
    try {
      const res = await adminCenterApi.deactivateEmployee(deactivateTarget._id, {
        reason: deactivateReason || 'Admin deactivation',
        newOwnerId: newOwnerId || undefined
      });
      setDeactivateSteps(res.steps || []);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleReactivate(emp) {
    setError('');
    setNotice('');
    try {
      const res = await adminCenterApi.reactivateEmployee(emp._id);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleBulkRole(newRole) {
    if (!selectedIds.length) return;
    setError('');
    setNotice('');
    try {
      const res = await adminCenterApi.bulkUpdateEmployees({ ids: selectedIds, role: newRole });
      setNotice(res.message);
      setSelectedIds([]);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  function toggleSelect(id) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const activeOwners = rows.filter((r) => r.isActive && r._id !== deactivateTarget?._id);

  return (
    <AdminLayout search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Employees</div>
          <h1>Employees</h1>
          <p>Manage employee accounts, roles, ownership handoffs, and instant deactivation.</p>
        </div>
        <div className="ac-head-actions">
          <button type="button" className="ac-btn primary" onClick={() => setShowAdd(true)}>
            <PlusIcon size={15} />
            <span>Add employee</span>
          </button>
        </div>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span><button className="ac-btn sm" onClick={() => setNotice('')}>Dismiss</button></div>}
      {error && <div className="ac-banner error"><span>{error}</span><button className="ac-btn sm" onClick={() => setError('')}>Dismiss</button></div>}

      <section className="ac-kpi-grid">
        <article className="ac-kpi"><span>Active employees</span><strong>{counts.active ?? 0}</strong><small>Can sign in now</small></article>
        <article className="ac-kpi"><span>Departments</span><strong>{counts.departments ?? 0}</strong><small className="muted">Directory groups</small></article>
        <article className="ac-kpi"><span>Deactivated</span><strong>{counts.deactivated ?? 0}</strong><small className="muted">Blocked from sign-in</small></article>
        <article className="ac-kpi"><span>Account requests</span><strong>{counts.accountRequests ?? 0}</strong><small className={counts.accountRequests > 0 ? 'warn' : ''}>Awaiting approval</small></article>
      </section>

      <section className="ac-panel">
        <div className="ac-toolbar">
          <input
            className="ac-input"
            style={{ minWidth: 220 }}
            placeholder="Search name, email, employee ID…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
          <select className="ac-select" value={department} onChange={(e) => { setDepartment(e.target.value); setPage(1); }}>
            <option value="all">Department: All</option>
            {departments.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <select className="ac-select" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
            <option value="all">Role: All</option>
            <option value="admin">Admin</option>
            <option value="member">Member</option>
          </select>
          <select className="ac-select" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">Status: All</option>
            <option value="active">Active</option>
            <option value="deactivated">Deactivated</option>
          </select>

          {selectedIds.length > 0 && (
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
              <span className="ac-chip blue">{selectedIds.length} selected</span>
              <button type="button" className="ac-btn sm" onClick={() => handleBulkRole('admin')}>Make Admin</button>
              <button type="button" className="ac-btn sm" onClick={() => handleBulkRole('member')}>Make Member</button>
            </div>
          )}
        </div>

        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead>
              <tr>
                <th style={{ width: 32 }} />
                <th>Employee</th>
                <th>Department</th>
                <th>Role</th>
                <th>Spaces</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((emp) => {
                const name = `${emp.firstName || ''} ${emp.lastName || ''}`.trim() || emp.email;
                const init = `${emp.firstName?.[0] || 'U'}${emp.lastName?.[0] || ''}`.toUpperCase();
                return (
                  <tr key={emp._id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(emp._id)}
                        onChange={() => toggleSelect(emp._id)}
                        aria-label={`Select ${name}`}
                      />
                    </td>
                    <td>
                      <div className="ac-person-cell">
                        <span className="ac-person-avatar">{init}</span>
                        <div>
                          <strong>{name}</strong>
                          <small>{emp.email}{emp.employeeId ? ` · ${emp.employeeId}` : ''}</small>
                        </div>
                      </div>
                    </td>
                    <td>{emp.department || 'General'}</td>
                    <td>
                      <span className={`ac-chip ${emp.role === 'admin' ? 'purple' : 'gray'}`}>
                        {emp.role === 'admin' ? 'Admin' : 'Employee'}
                      </span>
                    </td>
                    <td>{emp.ownedSpacesCount || 0}</td>
                    <td>
                      <span className={`ac-chip ${emp.isActive ? 'green' : 'red'}`}>
                        {emp.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td>
                      {emp.isActive ? (
                        <button type="button" className="ac-btn sm danger" onClick={() => openDeactivate(emp)}>
                          Deactivate
                        </button>
                      ) : (
                        <button type="button" className="ac-btn sm success" onClick={() => handleReactivate(emp)}>
                          Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#7684a0' }}>
          <span>Showing {rows.length} of {pagination.total} employees</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="ac-btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
            <span style={{ padding: '6px 8px' }}>Page {pagination.page} / {pagination.pages}</span>
            <button type="button" className="ac-btn sm" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </div>
        </div>
      </section>

      {/* Add Employee Modal */}
      {showAdd && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-head">
              <div>
                <h2>Add employee</h2>
                <p>Creates a new MongoDB employee account directly from Admin Center.</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setShowAdd(false)}><XIcon size={16} /></button>
            </div>
            <form onSubmit={handleAddSubmit} className="modal-form">
              <div className="ac-form-grid">
                <label className="ac-field"><span>First name</span><input required value={addForm.firstName} onChange={(e) => setAddForm({ ...addForm, firstName: e.target.value })} /></label>
                <label className="ac-field"><span>Last name</span><input value={addForm.lastName} onChange={(e) => setAddForm({ ...addForm, lastName: e.target.value })} /></label>
              </div>
              <label className="ac-field"><span>Work email</span><input type="email" required value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} /></label>
              <label className="ac-field"><span>Temporary password</span><input type="password" minLength={8} required value={addForm.password} onChange={(e) => setAddForm({ ...addForm, password: e.target.value })} /></label>
              <div className="ac-form-grid">
                <label className="ac-field"><span>Department</span><input value={addForm.department} onChange={(e) => setAddForm({ ...addForm, department: e.target.value })} /></label>
                <label className="ac-field">
                  <span>Role</span>
                  <select value={addForm.role} onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}>
                    <option value="member">Employee</option>
                    <option value="admin">Admin</option>
                  </select>
                </label>
              </div>
              <div className="modal-actions">
                <button type="button" className="ac-btn" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" className="ac-btn primary" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* A03 Deactivate Employee Modal */}
      {deactivateTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card" style={{ width: 'min(540px, 100%)' }}>
            <div className="modal-head">
              <div>
                <h2>Deactivate {deactivateTarget.firstName} {deactivateTarget.lastName}?</h2>
                <p>Revokes access, removes them from live meetings, and logs the action.</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setDeactivateTarget(null)}><XIcon size={16} /></button>
            </div>

            {deactivateSteps.length > 0 ? (
              <div className="ac-step-list">
                {deactivateSteps.map((s) => (
                  <div className="ac-step-row" key={s.label}>
                    <span><CheckIcon size={14} /> <strong>{s.label}</strong></span>
                    <small>{s.detail}</small>
                  </div>
                ))}
                <div className="modal-actions" style={{ marginTop: 10 }}>
                  <button type="button" className="ac-btn primary" onClick={() => setDeactivateTarget(null)}>Done</button>
                </div>
              </div>
            ) : (
              <form onSubmit={confirmDeactivate} className="modal-form">
                {deactivatePreview?.ownedSpaces?.length > 0 && (
                  <label className="ac-field">
                    <span>Reassign {deactivatePreview.ownedSpaces.length} owned space(s) to</span>
                    <select value={newOwnerId} onChange={(e) => setNewOwnerId(e.target.value)}>
                      <option value="">Leave flagged as ownerless</option>
                      {activeOwners.map((o) => (
                        <option key={o._id} value={o._id}>
                          {o.firstName} {o.lastName} ({o.email})
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {deactivatePreview?.activeMeetings?.length > 0 && (
                  <div className="ac-banner">
                    <span>Currently in {deactivatePreview.activeMeetings.length} live meeting(s) — will be removed immediately.</span>
                  </div>
                )}

                <label className="ac-field">
                  <span>Reason (saved to audit log)</span>
                  <input
                    placeholder="e.g. Resignation · HR ticket"
                    value={deactivateReason}
                    onChange={(e) => setDeactivateReason(e.target.value)}
                    required
                  />
                </label>

                <div className="modal-actions">
                  <button type="button" className="ac-btn" onClick={() => setDeactivateTarget(null)}>Cancel</button>
                  <button type="submit" className="ac-btn danger-solid" disabled={busy}>
                    {busy ? 'Deactivating…' : 'Deactivate account'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
