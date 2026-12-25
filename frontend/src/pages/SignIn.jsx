import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import FormField from '../components/FormField.jsx';
import { authApi } from '../services/api.js';
import {
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  ShieldCheckIcon,
  WorkspaceWindowIcon
} from '../components/Icons.jsx';

export default function SignIn() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await authApi.login(email, password);
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem('vynex_token', data.token);
      navigate(data.user?.role === 'admin' ? '/admin' : '/home');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <div className="auth-content signin-content">
        <div className="auth-top-logo">
          <img src="/assets/vynex-logo.png" alt="VYNEX — Where Work Connects" />
        </div>

        <div className="form-heading">
          <h2>Welcome back</h2>
          <p>Sign in with your work account or organization SSO.</p>
        </div>

        <div className="sso-row">
          <button
            className="btn btn-outline"
            type="button"
            onClick={() =>
              setNotice('SSO is a placeholder. Connect your organization identity provider to enable it.')
            }
          >
            <LockIcon size={16} className="btn-icon-muted" />
            <span>Continue with SSO</span>
          </button>
          <button
            className="btn btn-outline"
            type="button"
            onClick={() =>
              setNotice('Google Workspace sign-in is a placeholder until OAuth is configured.')
            }
          >
            <WorkspaceWindowIcon size={16} className="btn-icon-muted" />
            <span>Google Workspace</span>
          </button>
        </div>

        <div className="separator">
          <span>OR WITH EMAIL</span>
        </div>

        <form onSubmit={submit} className="auth-form">
          <FormField
            label="Work email"
            type="email"
            autoComplete="username"
            placeholder="fathima@acme-corp.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <div className="field">
            <div className="password-label">
              <span>Password</span>
              <Link to="/reset-password">Forgot password?</Link>
            </div>
            <div className="input-with-action">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="input-action-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
              </button>
            </div>
          </div>

          <label className="remember">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
            />
            <span>Keep me signed in for 14 days</span>
          </label>

          {error && <p className="message error" role="alert">{error}</p>}
          {notice && <p className="message" role="status">{notice}</p>}

          <button className="btn btn-primary submit-btn" disabled={busy}>
            <span>{busy ? 'Signing in…' : 'Sign in securely'}</span>
            {!busy && <ArrowRightIcon size={17} className="btn-arrow" />}
          </button>
        </form>

        <div className="signin-footer">
          <div className="secure-note">
            <ShieldCheckIcon size={15} className="secure-icon" />
            <span>Enterprise-grade security</span>
          </div>
          <div className="bottom-link">
            New here? <Link to="/request-access">Request access</Link>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
