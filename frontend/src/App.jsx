import { Navigate, Route, Routes } from 'react-router-dom';
import SignIn from './pages/SignIn.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import RequestAccess from './pages/RequestAccess.jsx';
import Register from './pages/Register.jsx';
import Home from './pages/Home.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminEmployees from './pages/admin/AdminEmployees.jsx';
import AdminRoles from './pages/admin/AdminRoles.jsx';
import AdminTeams from './pages/admin/AdminTeams.jsx';
import AdminMeetings from './pages/admin/AdminMeetings.jsx';
import AdminAuditLog from './pages/admin/AdminAuditLog.jsx';
import AdminApprovals from './pages/admin/AdminApprovals.jsx';
import AdminSettings from './pages/admin/AdminSettings.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import './app.css';
import './dashboard.css';
import './features.css';
import './meeting.css';
import './admin.css';
import Account from './pages/Account.jsx';

export default function App() {
  return <Routes>
    <Route path="/" element={<Navigate to="/sign-in" replace />} />
    <Route path="/sign-in" element={<SignIn />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/request-access" element={<RequestAccess />} />
    <Route path="/register" element={<Register />} />
    <Route path="/home" element={<ProtectedRoute><Home /></ProtectedRoute>} />
    <Route path="/admin" element={<ProtectedRoute adminOnly><AdminOverview /></ProtectedRoute>} />
    <Route path="/admin/employees" element={<ProtectedRoute adminOnly><AdminEmployees /></ProtectedRoute>} />
    <Route path="/admin/roles" element={<ProtectedRoute adminOnly><AdminRoles /></ProtectedRoute>} />
    <Route path="/admin/teams" element={<ProtectedRoute adminOnly><AdminTeams /></ProtectedRoute>} />
    <Route path="/admin/meetings" element={<ProtectedRoute adminOnly><AdminMeetings /></ProtectedRoute>} />
    <Route path="/admin/audit" element={<ProtectedRoute adminOnly><AdminAuditLog /></ProtectedRoute>} />
    <Route path="/admin/approvals" element={<ProtectedRoute adminOnly><AdminApprovals /></ProtectedRoute>} />
    <Route path="/admin/settings" element={<ProtectedRoute adminOnly><AdminSettings /></ProtectedRoute>} />
    <Route path="/admin/access" element={<Navigate to="/admin/approvals" replace />} />
    <Route path="/admin/users" element={<Navigate to="/admin/employees" replace />} />
    <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
    <Route path="*" element={<Navigate to="/sign-in" replace />} />
  </Routes>;
}
