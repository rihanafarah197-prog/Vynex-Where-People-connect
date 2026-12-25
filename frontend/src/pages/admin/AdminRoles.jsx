import { useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminApi, adminCenterApi } from '../../services/api.js';

export default function AdminRoles() {
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      const res = await adminCenterApi.roles();
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleAdminRole(user) {
    setError('');
    setNotice('');
    try {
      const nextRole = user.role === 'admin' ? 'member' : 'admin';
      const res = await adminApi.updateUser(user._id, { role: nextRole });
      setNotice(res.message || `Updated role to ${nextRole}.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const columns = data?.columns || [];
  const capabilities = data?.capabilities || [];
  const holders = data?.elevatedHolders || [];

  return (
    <AdminLayout>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Roles & permissions</div>
          <h1>Roles & permissions</h1>
          <p>Admins manage governance & membership without reading private channels or DMs.</p>
        </div>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span></div>}
      {error && <div className="ac-banner error"><span>{error}</span></div>}

      <section className="ac-panel">
        <div className="ac-panel-head">
          <div>
            <h2>Capability matrix</h2>
            <p>Every role change is recorded in the audit log with actor, target, and timestamp.</p>
          </div>
        </div>
        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead>
              <tr>
                <th>Capability</th>
                {columns.map((c) => <th key={c}>{c}</th>)}
              </tr>
            </thead>
            <tbody>
              {capabilities.map((cap) => (
                <tr key={cap.name}>
                  <td>
                    <strong style={{ display: 'block', fontSize: 13 }}>{cap.name}</strong>
                    <small style={{ color: '#7684a0', fontSize: 11 }}>{cap.group}</small>
                  </td>
                  {cap.values.map((v, idx) => (
                    <td key={idx}>
                      <span className={`ac-chip ${v === 'Yes' ? 'green' : v === 'No' ? 'red' : v === '—' ? 'gray' : 'blue'}`}>
                        {v}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="ac-panel">
        <div className="ac-panel-head">
          <div>
            <h2>Elevated role holders</h2>
            <p>{holders.length} account{holders.length === 1 ? '' : 's'} with admin or elevated privileges</p>
          </div>
        </div>
        <div className="ac-table-wrap">
          <table className="ac-table">
            <thead>
              <tr>
                <th>Person</th>
                <th>Primary role</th>
                <th>Department</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {holders.map((u) => (
                <tr key={u._id}>
                  <td>
                    <div className="ac-person-cell">
                      <span className="ac-person-avatar">{`${u.firstName?.[0] || 'U'}${u.lastName?.[0] || ''}`.toUpperCase()}</span>
                      <div>
                        <strong>{u.firstName} {u.lastName}</strong>
                        <small>{u.email}</small>
                      </div>
                    </div>
                  </td>
                  <td><span className={`ac-chip ${u.role === 'admin' ? 'purple' : 'blue'}`}>{u.role}</span></td>
                  <td>{u.department || 'General'}</td>
                  <td><span className={`ac-chip ${u.isActive ? 'green' : 'red'}`}>{u.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td>
                    <button type="button" className="ac-btn sm" onClick={() => toggleAdminRole(u)}>
                      {u.role === 'admin' ? 'Demote to member' : 'Promote to admin'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </AdminLayout>
  );
}
