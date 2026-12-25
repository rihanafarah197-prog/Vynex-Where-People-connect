import { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { authApi, adminCenterApi, clearAuth } from '../services/api.js';
import {
  ArrowLeftIcon,
  CheckSquareIcon,
  FileTextIcon,
  HomeIcon,
  LockIcon,
  LogOutIcon,
  SearchIcon,
  ShieldCheckIcon,
  ShieldIcon,
  UsersIcon,
  VideoIcon
} from './Icons.jsx';

const ADMIN_NAV = [
  { to: '/admin', end: true, label: 'Overview', Icon: HomeIcon },
  { to: '/admin/employees', label: 'Employees', Icon: UsersIcon },
  { to: '/admin/roles', label: 'Roles & permissions', Icon: ShieldCheckIcon },
  { to: '/admin/teams', label: 'Teams & channels', Icon: UsersIcon, badgeKey: 'ownerless' },
  { to: '/admin/meetings', label: 'Meetings', Icon: VideoIcon, badgeKey: 'live' },
  { to: '/admin/audit', label: 'Audit log', Icon: FileTextIcon },
  { to: '/admin/approvals', label: 'Approvals', Icon: CheckSquareIcon, badgeKey: 'approvals' },
  { to: '/admin/settings', label: 'Platform settings', Icon: ShieldIcon }
];

export default function AdminLayout({ children, search = '', onSearchChange }) {
  const [user, setUser] = useState(null);
  const [counts, setCounts] = useState({ ownerless: 0, live: 0, approvals: 0, healthy: true });
  const navigate = useNavigate();

  useEffect(() => {
    const ctrl = new AbortController();
    authApi
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {});
    adminCenterApi
      .overview(ctrl.signal)
      .then((res) => {
        setCounts({
          ownerless: res?.metrics?.spacesWithoutOwner || 0,
          live: res?.metrics?.liveMeetings || 0,
          approvals: (res?.metrics?.pendingAccessRequests || 0) + (res?.metrics?.openApprovals || 0),
          healthy: res?.systemHealth?.dbConnected !== false
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  const fullName = user
    ? `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
    : 'Administrator';
  const initials = user?.lastName
    ? `${user.firstName?.[0] || 'A'}${user.lastName[0]}`.toUpperCase()
    : (user?.firstName || user?.email || 'AD').slice(0, 2).toUpperCase();

  function handleLogout() {
    clearAuth();
    navigate('/sign-in');
  }

  return (
    <div className="ac-shell">
      <aside className="ac-sidebar">
        <Link className="ac-brand" to="/admin">
          <span className="ac-brand-logo">
            <img src="/assets/vynex-icon.png" alt="VYNEX" />
          </span>
          <span>
            <strong>VYNEX</strong>
            <small>Where work connects</small>
          </span>
        </Link>

        <div className="ac-mode-card">
          <div>
            <strong>Admin Center</strong>
            <small>Role-separated console</small>
          </div>
          <ShieldCheckIcon size={18} />
        </div>

        <Link className="ac-switch-btn" to="/home">
          <ArrowLeftIcon size={14} />
          <span>Switch to workspace</span>
        </Link>

        <nav className="ac-nav" aria-label="Admin navigation">
          {ADMIN_NAV.map(({ to, end, label, Icon, badgeKey }) => {
            const count = badgeKey ? counts[badgeKey] : 0;
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) => `ac-nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span className="ac-nav-label">{label}</span>
                {badgeKey === 'live' && count > 0 && (
                  <span className="ac-nav-badge live">{count} live</span>
                )}
                {badgeKey === 'ownerless' && count > 0 && (
                  <span className="ac-nav-badge">{count}</span>
                )}
                {badgeKey === 'approvals' && count > 0 && (
                  <span className="ac-nav-badge next">{count}</span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="ac-it-box">
          <span>IT / SECURITY ONLY</span>
          <strong>
            SSO & retention <small><LockIcon size={12} /> View</small>
          </strong>
        </div>

        <div className="ac-profile-bar">
          <span className="ac-avatar">{initials}</span>
          <div className="ac-profile-copy">
            <strong>{fullName}</strong>
            <small>Administrator</small>
          </div>
          <button
            type="button"
            className="logout-btn"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOutIcon size={16} />
          </button>
        </div>
      </aside>

      <div className="ac-main">
        <header className="ac-topbar">
          <label className="ac-search">
            <SearchIcon size={16} />
            <input
              placeholder="Search employees, teams, audit events…"
              value={search}
              onChange={(e) => {
                if (onSearchChange) onSearchChange(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !onSearchChange && e.currentTarget.value.trim()) {
                  navigate('/admin/employees');
                }
              }}
            />
          </label>

          <span className={`ac-health-pill ${counts.healthy ? '' : 'warn'}`}>
            <i />
            <span>{counts.healthy ? 'All systems operational' : 'Database degraded'}</span>
          </span>
        </header>

        <main className="ac-content">{children}</main>
      </div>
    </div>
  );
}
