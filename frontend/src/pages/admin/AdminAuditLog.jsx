import { useCallback, useEffect, useState } from 'react';
import AdminLayout from '../../components/AdminLayout.jsx';
import { adminCenterApi } from '../../services/api.js';

function resultChipClass(result) {
  if (result === 'Success') return 'green';
  if (result === 'Denied' || result === 'Failed') return 'red';
  if (result === 'Pending' || result === 'Flagged') return 'amber';
  if (result === 'In progress') return 'blue';
  return 'gray';
}

export default function AdminAuditLog() {
  const [search, setSearch] = useState('');
  const [result, setResult] = useState('all');
  const [action, setAction] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await adminCenterApi.auditLogs({ search, result, action, page, limit: 15 });
      setData(res);
    } catch (err) {
      setError(err.message);
    }
  }, [search, result, action, page]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  const logs = data?.logs || [];
  const stats = data?.stats || {};
  const pagination = data?.pagination || { page: 1, pages: 1, total: 0 };
  const actions = data?.actions || [];

  async function handleExport() {
    try {
      await adminCenterApi.exportAuditCsv();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <AdminLayout search={search} onSearchChange={(v) => { setSearch(v); setPage(1); }}>
      <header className="ac-page-head">
        <div>
          <div className="ac-breadcrumb">Admin Center / Audit log</div>
          <h1>Audit log</h1>
          <p>Tamper-evident hash-chained record of administrative, role, access, and settings events.</p>
        </div>
        <button type="button" className="ac-btn primary" onClick={handleExport}>Export CSV</button>
      </header>

      {error && <div className="ac-banner error"><span>{error}</span></div>}

      <section className="ac-kpi-grid">
        <article className="ac-kpi"><span>Total events</span><strong>{stats.total ?? 0}</strong><small className="muted">Stored in MongoDB</small></article>
        <article className="ac-kpi"><span>Admin actions</span><strong>{stats.adminActions ?? 0}</strong><small>Tracked with actor & IP</small></article>
        <article className="ac-kpi"><span>Denied</span><strong>{stats.denied ?? 0}</strong><small className="warn">Policy blocks</small></article>
        <article className="ac-kpi"><span>Failed</span><strong>{stats.failed ?? 0}</strong><small className="muted">Auth / system failures</small></article>
      </section>

      <section className={selected ? 'ac-grid-2' : ''}>
        <article className="ac-panel">
          <div className="ac-toolbar">
            <input className="ac-input" style={{ minWidth: 220 }} placeholder="Search actor, target, event…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
            <select className="ac-select" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
              <option value="all">Event: All</option>
              {actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
            <select className="ac-select" value={result} onChange={(e) => { setResult(e.target.value); setPage(1); }}>
              <option value="all">Result: All</option>
              <option value="Success">Success</option>
              <option value="Denied">Denied</option>
              <option value="Failed">Failed</option>
              <option value="Pending">Pending</option>
              <option value="Flagged">Flagged</option>
            </select>
          </div>

          <div className="ac-table-wrap">
            <table className="ac-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Event</th>
                  <th>Target</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={5} style={{ textAlign: 'center', color: '#7684a0', padding: 24 }}>No audit entries match your filters.</td></tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log._id} style={{ cursor: 'pointer' }} onClick={() => setSelected(log)}>
                      <td>{new Date(log.createdAt).toLocaleString()}</td>
                      <td><strong>{log.actorName}</strong></td>
                      <td><span className="ac-chip gray">{log.action}</span></td>
                      <td>{log.target}</td>
                      <td><span className={`ac-chip ${resultChipClass(log.result)}`}>{log.result}</span></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: '#7684a0' }}>
            <span>Showing {logs.length} of {pagination.total} events</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="ac-btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <span style={{ padding: '6px 8px' }}>Page {pagination.page} / {pagination.pages}</span>
              <button type="button" className="ac-btn sm" disabled={page >= pagination.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          </div>
        </article>

        {selected && (
          <article className="ac-panel">
            <div className="ac-panel-head">
              <div>
                <h2>Event details</h2>
                <p>Tamper-evident hash chain</p>
              </div>
              <button type="button" className="ac-btn sm" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div className="ac-kv-list">
              <div className="ac-kv-row"><span>Actor</span><strong>{selected.actorName} ({selected.actorRole})</strong></div>
              <div className="ac-kv-row"><span>Event</span><strong>{selected.action}</strong></div>
              <div className="ac-kv-row"><span>Target</span><strong>{selected.target}</strong></div>
              <div className="ac-kv-row"><span>Time</span><strong>{new Date(selected.createdAt).toLocaleString()}</strong></div>
              <div className="ac-kv-row"><span>Source IP</span><strong>{selected.sourceIp || '—'}</strong></div>
              <div className="ac-kv-row"><span>Request ID</span><strong>{selected.requestId || '—'}</strong></div>
              {selected.reason && <div className="ac-kv-row"><span>Reason</span><strong>{selected.reason}</strong></div>}
              <div className="ac-kv-row"><span>Entry Hash</span><strong><code>{selected.entryHash}</code></strong></div>
            </div>
            {selected.changes?.length > 0 && (
              <div className="ac-code-diff">
                {selected.changes.map((c, i) => (
                  <span key={i} className={c.startsWith('+') ? 'add' : c.startsWith('-') ? 'del' : ''}>
                    {c}
                  </span>
                ))}
              </div>
            )}
          </article>
        )}
      </section>
    </AdminLayout>
  );
}
