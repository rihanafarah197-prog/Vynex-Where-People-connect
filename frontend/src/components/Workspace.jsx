import { useEffect, useState } from 'react';
import { authApi, workApi } from '../services/api.js';

const who = a => `${a?.firstName || ''} ${a?.lastName || ''}`.trim() || a?.email || 'Former member';

export default function Workspace({ view }) {
  const [items, setItems] = useState(null);
  const [me, setMe] = useState({});
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => workApi.list(view).then(d => setItems(d.items)).catch(e => setError(e.message));

  useEffect(() => {
    setItems(null); setText(''); setError(''); load();
    authApi.me().then(d => setMe(d.user)).catch(() => {});
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [view]);

  async function run(action) {
    setBusy(true); setError('');
    try { await action(); await load(); return true; }
    catch (e) { setError(e.message); return false; }
    finally { setBusy(false); }
  }
  async function add(e) {
    e.preventDefault();
    if (text.trim() && await run(() => workApi.add(view, view === 'tasks' ? { title: text } : { text }))) setText('');
  }
  function upload(e) {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return setError('Files can be up to 5 MB.');
    run(() => workApi.upload(file));
  }
  const list = view === 'messages' ? [...(items || [])].reverse() : items || [];

  return <section className="panel work-panel" key={view}>
    <h2>{{ messages: 'Team messages', tasks: 'Team tasks', files: 'Shared files' }[view]}</h2>
    <p>Everyone in the workspace can see these.</p>
    {error && <p className="message error">{error}</p>}
    {view === 'files'
      ? <label className="work-upload">{busy ? 'Working…' : 'Upload a file (up to 5 MB)'}<input type="file" onChange={upload} disabled={busy} /></label>
      : <form className="work-form" onSubmit={add}>
          <input value={text} onChange={e => setText(e.target.value)} maxLength={view === 'tasks' ? 200 : 2000} placeholder={view === 'tasks' ? 'New task' : 'Write a message'} />
          <button disabled={busy || !text.trim()}>{view === 'tasks' ? 'Add task' : 'Send'}</button>
        </form>}
    {!items ? <p>Loading…</p> : !list.length ? <p>Nothing here yet. Add the first one above.</p> :
      <ul className="work-list">{list.map(i => <li key={i._id}>
        {view === 'tasks' && <input type="checkbox" checked={i.done} aria-label={`Done: ${i.title}`} onChange={() => run(() => workApi.toggle(i._id, !i.done))} />}
        <div className={i.done ? 'done' : ''}>
          <b>{view === 'messages' ? who(i.author) : i.title || i.name}</b>
          {view === 'messages' && <span>{i.text}</span>}
          <small>{view !== 'messages' && `${who(i.author)}, `}{new Date(i.createdAt).toLocaleString()}</small>
        </div>
        {view === 'files' && <button onClick={() => run(() => workApi.download(i))}>Download</button>}
        {(i.author?._id === me._id || me.role === 'admin') && <button className="danger" onClick={() => window.confirm('Delete this?') && run(() => workApi.remove(view, i._id))}>Delete</button>}
      </li>)}</ul>}
  </section>;
}
