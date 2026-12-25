const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getToken() {
  return localStorage.getItem('vynex_token') || sessionStorage.getItem('vynex_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': options.body instanceof Blob ? 'application/octet-stream' : 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status}).`);
  return data;
}

export const authApi = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),
  forgotPassword: email => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (token, password) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) })
};
export const accessApi = {
  submit: payload => request('/access/request', { method: 'POST', body: JSON.stringify(payload) }),
  register: (token, password) => request('/access/register', { method: 'POST', body: JSON.stringify({ token, password }) })
};
export const adminApi = {
  listRequests: () => request('/admin/access-requests'),
  approve: id => request(`/admin/access-requests/${id}/approve`, { method: 'PATCH' }),
  resend: id => request(`/admin/access-requests/${id}/approve`, { method: 'PATCH' }),
  reject: id => request(`/admin/access-requests/${id}/reject`, { method: 'PATCH' }),
  listUsers: () => request('/admin/users'),
  updateUser: (id, changes) => request(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })
};
export const adminCenterApi = {
  overview: (signal) => request('/admin/overview', { signal }),
  employees: (params = {}, signal) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    ).toString();
    return request(`/admin/employees${qs ? `?${qs}` : ''}`, { signal });
  },
  createEmployee: (payload) => request('/admin/employees', json('POST', payload)),
  bulkUpdateEmployees: (payload) => request('/admin/employees/bulk', json('PATCH', payload)),
  deactivationPreview: (id) => request(`/admin/employees/${encodeURIComponent(id)}/deactivation-preview`),
  deactivateEmployee: (id, payload) => request(`/admin/employees/${encodeURIComponent(id)}/deactivate`, json('POST', payload)),
  reactivateEmployee: (id) => request(`/admin/employees/${encodeURIComponent(id)}/reactivate`, { method: 'POST' }),
  roles: (signal) => request('/admin/roles', { signal }),
  teams: (params = {}, signal) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    ).toString();
    return request(`/admin/teams${qs ? `?${qs}` : ''}`, { signal });
  },
  createTeam: (payload) => request('/admin/teams', json('POST', payload)),
  updateTeam: (id, payload) => request(`/admin/teams/${encodeURIComponent(id)}`, json('PATCH', payload)),
  deleteTeam: (id) => request(`/admin/teams/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  meetings: (signal) => request('/admin/meetings', { signal }),
  updateMeetingPolicy: (slug, payload) =>
    request(`/admin/meetings/${encodeURIComponent(slug)}/policy`, json('PATCH', payload)),
  endMeeting: (slug) => request(`/admin/meetings/${encodeURIComponent(slug)}/end`, { method: 'POST' }),
  auditLogs: (params = {}, signal) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '' && v !== 'all')
    ).toString();
    return request(`/admin/audit-logs${qs ? `?${qs}` : ''}`, { signal });
  },
  exportAuditCsv: async () => {
    const res = await fetch(`${API_URL}/admin/audit-logs/export`, {
      headers: { Authorization: `Bearer ${getToken()}` }
    });
    if (!res.ok) throw new Error('Export failed.');
    const blob = await res.blob();
    const link = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: 'vynex-audit-log.csv'
    });
    link.click();
    URL.revokeObjectURL(link.href);
  },
  approvals: (signal) => request('/admin/approvals', { signal }),
  createApproval: (payload) => request('/admin/approvals', json('POST', payload)),
  nudgeApproval: (id) => request(`/admin/approvals/${encodeURIComponent(id)}/nudge`, { method: 'POST' }),
  decideApproval: (id, payload) => request(`/admin/approvals/${encodeURIComponent(id)}/decide`, json('PATCH', payload)),
  settings: (signal) => request('/admin/settings', { signal }),
  saveSettings: (payload) => request('/admin/settings', json('PATCH', payload))
};
export const workspaceApi = {
  overview: (signal) => request('/workspace/overview', { signal })
};
const json = (method, body) => ({ method, body: JSON.stringify(body) });
export const meetingApi = {
  list: (includeEnded = false, signal) =>
    request(`/workspace/meetings${includeEnded ? '?includeEnded=true' : ''}`, { signal }),
  directory: (search = '', signal) =>
    request(`/workspace/meetings/directory${search ? `?search=${encodeURIComponent(search)}` : ''}`, { signal }),
  create: (payload) =>
    request('/workspace/meetings', json('POST', payload)),
  get: (slug, signal) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}`, { signal }),
  addInvites: (slug, payload) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/invites`, json('POST', payload)),
  removeInvite: (slug, userId) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/invites/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
  requestJoin: (slug, { micOn, cameraOn, mediaPermission }) =>
    request(
      `/workspace/meetings/${encodeURIComponent(slug)}/join-request`,
      json('POST', { micOn, cameraOn, mediaPermission })
    ),
  decideLobby: (slug, userId, decision) =>
    request(
      `/workspace/meetings/${encodeURIComponent(slug)}/admit`,
      json('POST', { userId, decision })
    ),
  leave: (slug) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/leave`, { method: 'POST' }),
  end: (slug) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/end`, { method: 'POST' }),
  updateMyMedia: (slug, changes) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/participants/me/media`, json('PATCH', changes)),
  setRecording: (slug, recording) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/recording`, json('PATCH', { recording })),
  toggleHand: (slug, participantId, handRaised, doubtText = '') =>
    request(
      `/workspace/meetings/${encodeURIComponent(slug)}/participants/${encodeURIComponent(participantId)}/hand`,
      json('PATCH', typeof handRaised === 'boolean' ? { handRaised, doubtText } : { doubtText })
    ),
  addNote: (slug, text) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/notes`, json('POST', { text })),
  turnActionsIntoTasks: (slug) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/actions-to-tasks`, { method: 'POST' }),
  sendChat: (slug, text) =>
    request(`/workspace/meetings/${encodeURIComponent(slug)}/chat`, json('POST', { text }))
};
export const accountApi = {
  saveName: name => request('/account', json('PATCH', name)),
  changePassword: (current, password) => request('/account/password', json('POST', { current, password }))
};
export const workApi = {
  list: kind => request(`/workspace/${kind}`),
  add: (kind, body) => request(`/workspace/${kind}`, json('POST', body)),
  toggle: (id, done) => request(`/workspace/tasks/${id}`, json('PATCH', { done })),
  remove: (kind, id) => request(`/workspace/${kind}/${id}`, { method: 'DELETE' }),
  upload: file => request(`/workspace/files?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file }),
  download: async file => {
    const res = await fetch(`${API_URL}/workspace/files/${file._id}/download`, { headers: { Authorization: `Bearer ${getToken()}` } });
    if (!res.ok) throw new Error('Download failed.');
    const link = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await res.blob()), download: file.name });
    link.click();
    URL.revokeObjectURL(link.href);
  }
};
export function clearAuth() {
  localStorage.removeItem('vynex_token');
  sessionStorage.removeItem('vynex_token');
}
