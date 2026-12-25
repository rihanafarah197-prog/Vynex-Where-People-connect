import { Router } from 'express';
import requireAuth from '../middleware/requireAuth.js';
import requireAdmin from '../middleware/requireAdmin.js';
import {
  listAccessRequests,
  approveAccessRequest,
  rejectAccessRequest
} from '../controllers/admin.controller.js';
import { listUsers, updateUser } from '../controllers/users.controller.js';
import {
  adminEndMeeting,
  bulkUpdateEmployees,
  createApproval,
  createEmployee,
  createTeam,
  deactivateEmployee,
  decideApproval,
  deleteTeam,
  exportAuditLogsCsv,
  getAdminOverview,
  getDeactivationPreview,
  getRolesMatrix,
  getSettings,
  listAdminMeetings,
  listApprovals,
  listAuditLogs,
  listEmployees,
  listTeams,
  nudgeApproval,
  reactivateEmployee,
  updateMeetingPolicy,
  updateSettings,
  updateTeam
} from '../controllers/adminCenter.controller.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

// A01 Overview
router.get('/overview', wrap(getAdminOverview));

// A02 & A03 Employees + Deactivation
router.get('/employees', wrap(listEmployees));
router.post('/employees', wrap(createEmployee));
router.patch('/employees/bulk', wrap(bulkUpdateEmployees));
router.get('/employees/:id/deactivation-preview', wrap(getDeactivationPreview));
router.post('/employees/:id/deactivate', wrap(deactivateEmployee));
router.post('/employees/:id/reactivate', wrap(reactivateEmployee));

// Legacy user management (kept working)
router.get('/users', wrap(listUsers));
router.patch('/users/:id', wrap(updateUser));

// A04 Roles & Permissions
router.get('/roles', wrap(getRolesMatrix));

// A05 Teams & Channels
router.get('/teams', wrap(listTeams));
router.post('/teams', wrap(createTeam));
router.patch('/teams/:id', wrap(updateTeam));
router.delete('/teams/:id', wrap(deleteTeam));

// A06 Admin Meetings
router.get('/meetings', wrap(listAdminMeetings));
router.patch('/meetings/:slug/policy', wrap(updateMeetingPolicy));
router.post('/meetings/:slug/end', wrap(adminEndMeeting));

// A07 Audit Log
router.get('/audit-logs', wrap(listAuditLogs));
router.get('/audit-logs/export', wrap(exportAuditLogsCsv));

// A08 Approvals & Access Requests
router.get('/approvals', wrap(listApprovals));
router.post('/approvals', wrap(createApproval));
router.post('/approvals/:id/nudge', wrap(nudgeApproval));
router.patch('/approvals/:id/decide', wrap(decideApproval));
router.get('/access-requests', wrap(listAccessRequests));
router.patch('/access-requests/:id/approve', wrap(approveAccessRequest));
router.patch('/access-requests/:id/reject', wrap(rejectAccessRequest));

// A09 Platform Settings
router.get('/settings', wrap(getSettings));
router.patch('/settings', wrap(updateSettings));

export default router;
