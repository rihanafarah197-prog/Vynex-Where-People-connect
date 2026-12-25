import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi, accountApi } from '../services/api.js';

export default function Account() {
  const [name, setName] = useState({ firstName: '', lastName: '' });
  const [pass, setPass] = useState({ current: '', password: '', confirm: '' });
  const [status, setStatus] = useState({});
  useEffect(() => { authApi.me().then(({ user }) => setName({ firstName: user.firstName || '', lastName: user.lastName || '' })).catch(e => setStatus({ error: e.message })); }, []);

  async function send(e, action) {
    e.preventDefault(); setStatus({});
    try { setStatus({ ok: (await action()).message }); return true; }
    catch (err) { setStatus({ error: err.message }); return false; }
  }
  const field = (state, set, key, label, type = 'text', extra = {}) =>
    <label>{label}<input type={type} value={state[key]} onChange={e => set({ ...state, [key]: e.target.value })} {...extra} /></label>;

  return <div className="account-page"><main>
    <Link to="/home">Back to home</Link>
    <h1>Your account</h1>
    {status.error && <p className="message error">{status.error}</p>}{status.ok && <p className="message">{status.ok}</p>}
    <form className="admin-card work-panel" onSubmit={e => send(e, () => accountApi.saveName(name))}>
      <h2>Your name</h2>
      {field(name, setName, 'firstName', 'First name', 'text', { required: true, maxLength: 80 })}
      {field(name, setName, 'lastName', 'Last name', 'text', { maxLength: 80 })}
      <button>Save name</button>
    </form>
    <form className="admin-card work-panel" onSubmit={async e => {
      e.preventDefault();
      if (pass.password !== pass.confirm) return setStatus({ error: 'The new passwords do not match.' });
      if (await send(e, () => accountApi.changePassword(pass.current, pass.password))) setPass({ current: '', password: '', confirm: '' });
    }}>
      <h2>Password</h2>
      {field(pass, setPass, 'current', 'Current password', 'password', { required: true, autoComplete: 'current-password' })}
      {field(pass, setPass, 'password', 'New password', 'password', { required: true, minLength: 8, autoComplete: 'new-password' })}
      {field(pass, setPass, 'confirm', 'Repeat new password', 'password', { required: true, autoComplete: 'new-password' })}
      <button>Change password</button>
    </form>
  </main></div>;
}
