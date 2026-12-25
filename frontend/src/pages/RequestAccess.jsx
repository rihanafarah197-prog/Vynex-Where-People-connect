import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import { accessApi } from '../services/api.js';
import { ArrowLeftIcon, ChevronDownIcon } from '../components/Icons.jsx';

export default function RequestAccess() {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    team: 'Product & Design',
    note: ''
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const data = await accessApi.submit(form);
      setSuccess(data.message);
      setForm({ firstName: '', lastName: '', email: '', team: 'Product & Design', note: '' });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-content request-content">
        <Link className="back-link" to="/sign-in">
          <ArrowLeftIcon size={15} />
          <span>Back to sign in</span>
        </Link>

        <div className="form-heading">
          <h2>Request access</h2>
          <p>Your workspace admins review requests, usually within one working day.</p>
        </div>

        <form onSubmit={submit} className="auth-form">
          <div className="field-row">
            <FormField
              label="First name"
              name="firstName"
              placeholder="Liam"
              value={form.firstName}
              onChange={change}
              required
            />
            <FormField
              label="Last name"
              name="lastName"
              placeholder="Patel"
              value={form.lastName}
              onChange={change}
              required
            />
          </div>

          <FormField
            label="Work email"
            name="email"
            type="email"
            placeholder="name@acme-corp.com"
            value={form.email}
            onChange={change}
            required
          />

          <label className="field">
            <span>Team to join</span>
            <div className="select-wrap">
              <select name="team" value={form.team} onChange={change}>
                <option>Product & Design</option>
                <option>Engineering</option>
                <option>Marketing</option>
                <option>Sales</option>
                <option>Operations</option>
                <option>Other</option>
              </select>
              <ChevronDownIcon size={16} className="select-chevron" />
            </div>
          </label>

          <label className="field">
            <span>
              Note for the admin <em>(optional)</em>
            </span>
            <textarea
              name="note"
              placeholder="What will you work on?"
              rows="3"
              value={form.note}
              onChange={change}
            />
          </label>

          {error && <p className="message error" role="alert">{error}</p>}
          {success && <p className="message" role="status">{success}</p>}

          <button className="btn btn-primary submit-btn" disabled={busy}>
            <span>{busy ? 'Sending…' : 'Send request'}</span>
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
