import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminApi, adminCenterApi } from '../../services/api.js';

export default function AdminApprovals() {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('open'); // open | approved | rejected | all
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await adminCenterApi.approvals();
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAccessDecision(id, action) {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const res =
        action === 'approve'
          ? await adminApi.approve(id)
          : action === 'resend'
          ? await adminApi.resend(id)
          : await adminApi.reject(id);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function handleNudge(id) {
    setBusyId(id);
    setError('');
    try {
      const res = await adminCenterApi.nudgeApproval(id);
      setNotice(res.message);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  const stats = data?.stats || {};
  const rules = data?.routingRules || [];
  const accessRequests = (data?.accessRequests || []).filter((r) => {
    if (tab === 'all') return true;
    if (tab === 'open') return r.status === 'pending';
    return r.status === tab;
  });
  const workflowApprovals = (data?.workflowApprovals || []).filter((r) => {
    if (tab === 'all') return true;
    return r.status === tab;
  });

  return (
    <AdminLayout>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Approvals</div>
          <h1>Approvals</h1>
          <p>Approve workspace account requests and monitor SLA routing health.</p>
        </div>
        <div className="ac-tabs">
          {['open', 'approved', 'rejected', 'all'].map((t) => (
            <button key={t} type="button" className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </header>

      {notice && <div className="ac-banner success"><span>{notice}</span></div>}
      {error && <div className="ac-banner error"><span>{error}</span></div>}

      <section className="ac-kpi-grid">
        <article className="ac-kpi"><span>Open requests</span><strong>{stats.open ?? 0}</strong><small>{stats.waitingOnAdmin ?? 0} waiting on you</small></article>
        <article className="ac-kpi"><span>Over SLA</span><strong>{stats.overSla ?? 0}</strong><small className={stats.overSla > 0 ? 'warn' : 'muted'}>Needs nudge</small></article>
        <article className="ac-kpi"><span>Approved (30 days)</span><strong>{stats.approved30d ?? 0}</strong><small>Completed</small></article>
        <article className="ac-kpi"><span>Rejected (30 days)</span><strong>{stats.rejected30d ?? 0}</strong><small className="muted">With audit trail</small></article>
      </section>

      <section className="ac-grid-2">
        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Account access requests</h2>
              <p>Submitted via the sign-in portal’s Request access page.</p>
            </div>
          </div>

          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Team</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accessRequests.length === 0 ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', color: '#7684a0', padding: 24 }}>No account requests in this tab.</td></tr>
                ) : (
                  accessRequests.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <strong>{r.firstName} {r.lastName}</strong>
                        <div style={{ fontSize: 11.5, color: '#7684a0' }}>{r.email}</div>
                      </td>
                      <td><span className="ac-chip gray">{r.team}</span></td>
                      <td>
                        <span className={`ac-chip ${r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}`}>
                          {r.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {r.status === 'pending' && (
                            <>
                              <button type="button" className="ac-btn sm primary" disabled={busyId === r._id} onClick={() => handleAccessDecision(r._id, 'approve')}>Approve</button>
                              <button type="button" className="ac-btn sm danger" disabled={busyId === r._id} onClick={() => handleAccessDecision(r._id, 'reject')}>Reject</button>
                            </>
                          )}
                          {r.status === 'approved' && !r.registeredAt && (
                            <button type="button" className="ac-btn sm" disabled={busyId === r._id} onClick={() => handleAccessDecision(r._id, 'resend')}>Resend invite</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {workflowApprovals.length > 0 && (
            <>
              <div className="ac-panel-head" style={{ marginTop: 10 }}>
                <div><h2>Workflow queue</h2></div>
              </div>
              <div className="ac-kv-list">
                {workflowApprovals.map((a) => (
                  <div className="ac-attention-row" key={a._id}>
                    <div>
                      <strong>{a.title} ({a.code})</strong>
                      <p>Approver: {a.approverName} · Requested by {a.requesterName}</p>
                    </div>
                    {a.status === 'open' && (
                      <button type="button" className="ac-btn sm" disabled={busyId === a._id} onClick={() => handleNudge(a._id)}>
                        Nudge
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </article>

        <article className="ac-panel">
          <div className="ac-panel-head">
            <div>
              <h2>Routing rules</h2>
              <p>Who approves what across VYNEX</p>
            </div>
          </div>
          <div className="ac-kv-list">
            {rules.map((r) => (
              <div className="ac-kv-row" key={r.id}>
                <div>
                  <strong style={{ display: 'block', textAlign: 'left' }}>{r.label}</strong>
                  <span>→ {r.target}</span>
                </div>
                <span className="ac-chip blue">{r.sla}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </AdminLayout>
  );
}
