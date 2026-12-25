import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { authApi, clearAuth } from '../services/api.js';

export default function ProtectedRoute({ children, adminOnly = false }) {
  const [state, setState] = useState({ loading: true, user: null });
  useEffect(() => {
    let active = true;
    authApi.me().then(({ user }) => {
      if (active) setState({ loading: false, user });
    }).catch(() => {
      clearAuth();
      if (active) setState({ loading: false, user: null });
    });
    return () => { active = false; };
  }, []);
  if (state.loading) return <div className="route-loading"><span className="loader" /> Checking your secure session…</div>;
  if (!state.user) return <Navigate to="/sign-in" replace />;
  if (adminOnly && state.user.role !== 'admin') return <Navigate to="/home" replace />;
  return children;
}
