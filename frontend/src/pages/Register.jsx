import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import { accessApi } from '../services/api.js';
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, ShieldCheckIcon } from '../components/Icons.jsx';

export default function Register() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!token) {
      return setError('The invitation link is missing its token. Ask your admin to send a new invitation.');
    }
    if (password !== confirm) {
      return setError('Your passwords do not match.');
    }
    setBusy(true);
    try {
      await accessApi.register(token, password);
      navigate('/sign-in', { state: { notice: 'Account created. You can now sign in.' } });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-content reset-content">
        <Link className="back-link" to="/sign-in">
          <ArrowLeftIcon size={15} />
          <span>Back to sign in</span>
        </Link>

        <div className="auth-feature-icon" aria-hidden="true">
          <ShieldCheckIcon size={21} />
        </div>

        <div className="form-heading">
          <h2>Set up your account</h2>
          <p>Your workspace request has been approved. Create a password to activate your VYNEX account.</p>
        </div>

        <form onSubmit={submit} className="auth-form">
          <div className="field">
            <span>Create password</span>
            <div className="input-with-action">
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 8 characters"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="input-action-btn"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
              >
                {showPass ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
              </button>
            </div>
          </div>

          <FormField
            label="Confirm password"
            type={showPass ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Enter password again"
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />

          {error && <p className="message error" role="alert">{error}</p>}

          <button className="btn btn-primary submit-btn" disabled={busy}>
            <span>{busy ? 'Creating account…' : 'Create account'}</span>
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
