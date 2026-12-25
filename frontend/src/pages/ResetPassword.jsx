import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import { authApi } from '../services/api.js';
import { ArrowLeftIcon, EyeIcon, EyeOffIcon, LockIcon } from '../components/Icons.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (token && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const data = token
        ? await authApi.resetPassword(token, password)
        : await authApi.forgotPassword(email);
      setSuccess(data.message);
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
          <LockIcon size={21} />
        </div>

        <div className="form-heading">
          <h2>{token ? 'Choose a new password' : 'Reset your password'}</h2>
          <p>
            {token
              ? 'Create a new password for your VYNEX account.'
              : 'Enter your work email and we will send you a secure reset link. It expires in 30 minutes.'}
          </p>
        </div>

        <form onSubmit={submit} className="auth-form">
          {token ? (
            <>
              <div className="field">
                <span>New password</span>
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
            </>
          ) : (
            <FormField
              label="Work email"
              type="email"
              autoComplete="email"
              placeholder="fathima@acme-corp.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          )}

          {error && <p className="message error" role="alert">{error}</p>}
          {success && <p className="message" role="status">{success}</p>}

          <button className="btn btn-primary submit-btn" disabled={busy}>
            <span>{busy ? 'Please wait…' : token ? 'Update password' : 'Send reset link'}</span>
          </button>
        </form>

        <p className="sso-hint">
          Signed in with SSO? Reset your password with your identity provider instead.
        </p>
      </div>
    </AuthLayout>
  );
}
