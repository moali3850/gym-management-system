import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || '/api';
export const TOKEN_KEY = 'gym_token';

export const api = axios.create({ baseURL: BASE, timeout: 20000 });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Any 401 on an authenticated call means the session is gone (expired, revoked, user disabled).
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.startsWith('/auth/login') && localStorage.getItem(TOKEN_KEY)) {
      const code = err.response.data?.error?.code;
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: { code } }));
    }
    return Promise.reject(err);
  },
);

/** Human readable message from an axios error. */
export function errorMessage(err, fallback = 'Something went wrong') {
  if (err?.response?.data?.error) {
    const e = err.response.data.error;
    if (e.details?.length) return e.details.map((d) => d.message).join(' · ');
    return e.message || fallback;
  }
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond';
  if (err?.message === 'Network Error') return 'Cannot reach the server';
  return fallback;
}
export const errorCode = (err) => err?.response?.data?.error?.code;

/** Absolute URL for an uploaded image path such as /uploads/members/abc.jpg */
export function assetUrl(path) {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  const origin = BASE.startsWith('http') ? new URL(BASE).origin : '';
  return `${origin}${path}`;
}

const unwrap = (p) => p.then((r) => r.data);
const toForm = (obj) => {
  const fd = new FormData();
  Object.entries(obj).forEach(([k, v]) => {
    if (v === undefined || v === null) return;
    if (v instanceof File) fd.append(k, v);
    else fd.append(k, v);
  });
  return fd;
};
const clean = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
const list = (url) => (params) => unwrap(api.get(url, { params: clean(params) }));
const get = (url) => (id) => unwrap(api.get(`${url}/${id}`));
const post = (url) => (body) => unwrap(api.post(url, body));
const put = (url) => (id, body) => unwrap(api.put(`${url}/${id}`, body));
const del = (url) => (id, params) => unwrap(api.delete(`${url}/${id}`, { params }));
const crud = (url) => ({ list: list(url), get: get(url), create: post(url), update: put(url), remove: del(url) });
// Multipart variants (image upload): send FormData only when a File is present
const multipart = (url) => ({
  create: (body) => unwrap(api.post(url, toForm(body))),
  update: (id, body) => unwrap(api.put(`${url}/${id}`, toForm(body))),
});

export const AuthAPI = {
  login: (body) => unwrap(api.post('/auth/login', body)),
  register: (body) => unwrap(api.post('/auth/register', body)),
  me: () => unwrap(api.get('/auth/me')),
  refresh: () => unwrap(api.post('/auth/refresh')),
  logout: () => unwrap(api.post('/auth/logout')),
  updateProfile: (body) => unwrap(api.put('/auth/me', body)),
  changePassword: (body) => unwrap(api.post('/auth/change-password', body)),
  forgot: (body) => unwrap(api.post('/auth/forgot-password', body)),
  reset: (body) => unwrap(api.post('/auth/reset-password', body)),
};
export const DashboardAPI = { stats: () => unwrap(api.get('/dashboard/stats')), my: () => unwrap(api.get('/dashboard/my')) };
export const UsersAPI = crud('/users');
export const MembersAPI = {
  ...crud('/members'), ...multipart('/members'),
  history: (id, table, params) => unwrap(api.get(`/members/${id}/${table}`, { params: clean(params) })),
};
export const TrainersAPI = {
  ...crud('/trainers'), ...multipart('/trainers'),
  members: (id) => unwrap(api.get(`/trainers/${id}/members`)),
  assign: (id, member_ids) => unwrap(api.post(`/trainers/${id}/members`, { member_ids })),
  unassign: (id, memberId) => unwrap(api.delete(`/trainers/${id}/members/${memberId}`)),
  availability: (id) => unwrap(api.get(`/trainers/${id}/availability`)),
  setAvailability: (id, slots) => unwrap(api.put(`/trainers/${id}/availability`, { slots })),
  schedule: (id) => unwrap(api.get(`/trainers/${id}/schedule`)),
};
export const PlansAPI = crud('/plans');
export const DiscountsAPI = { ...crud('/discounts'), validate: (body) => unwrap(api.post('/discounts/validate', body)) };
export const SubscriptionsAPI = {
  list: list('/subscriptions'), get: get('/subscriptions'), create: post('/subscriptions'),
  expiring: (days = 7) => unwrap(api.get('/subscriptions/expiring', { params: { days } })),
  renew: (id, body = {}) => unwrap(api.post(`/subscriptions/${id}/renew`, body)),
  freeze: (id, body = {}) => unwrap(api.post(`/subscriptions/${id}/freeze`, body)),
  unfreeze: (id) => unwrap(api.post(`/subscriptions/${id}/unfreeze`)),
  cancel: (id) => unwrap(api.post(`/subscriptions/${id}/cancel`)),
};
export const PaymentsAPI = {
  list: list('/payments'), get: get('/payments'), create: post('/payments'),
  summary: (params) => unwrap(api.get('/payments/summary', { params: clean(params) })),
  refund: (id, body) => unwrap(api.post(`/payments/${id}/refund`, body)),
};
export const AttendanceAPI = {
  list: list('/attendance'),
  stats: (params) => unwrap(api.get('/attendance/stats', { params: clean(params) })),
  checkIn: (body) => unwrap(api.post('/attendance/check-in', body)),
  checkOut: (body) => unwrap(api.post('/attendance/check-out', body)),
};
export const ClassesAPI = {
  ...crud('/classes'),
  sessions: list('/sessions'),
  createSessions: (classId, body) => unwrap(api.post(`/classes/${classId}/sessions`, body)),
  updateSession: (id, body) => unwrap(api.put(`/sessions/${id}`, body)),
  cancelSession: (id) => unwrap(api.post(`/sessions/${id}/cancel`)),
  bookings: (sessionId) => unwrap(api.get(`/sessions/${sessionId}/bookings`)),
  book: (sessionId, body = {}) => unwrap(api.post(`/sessions/${sessionId}/bookings`, body)),
  cancelBooking: (id) => unwrap(api.delete(`/bookings/${id}`)),
  markBooking: (id, status) => unwrap(api.patch(`/bookings/${id}/attendance`, { status })),
};
export const EquipmentAPI = {
  ...crud('/equipment'),
  create: (body) => unwrap(api.post('/equipment', toForm(body))),
  update: (id, body) => unwrap(api.put(`/equipment/${id}`, toForm(body))),
  categories: () => unwrap(api.get('/equipment/categories')),
  createCategory: (name) => unwrap(api.post('/equipment/categories', { name })),
  maintenance: (id, params) => unwrap(api.get(`/equipment/${id}/maintenance`, { params: clean(params) })),
  maintenanceAll: list('/equipment/maintenance'),
  addMaintenance: (id, body) => unwrap(api.post(`/equipment/${id}/maintenance`, body)),
  completeMaintenance: (id, body = {}) => unwrap(api.put(`/equipment/maintenance/${id}/complete`, body)),
  cancelMaintenance: (id) => unwrap(api.delete(`/equipment/maintenance/${id}`)),
};
export const NotificationsAPI = {
  list: list('/notifications'),
  unread: () => unwrap(api.get('/notifications/unread-count')),
  read: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  readAll: () => unwrap(api.post('/notifications/read-all')),
  remove: (id) => unwrap(api.delete(`/notifications/${id}`)),
  broadcast: (body) => unwrap(api.post('/notifications/broadcast', body)),
};
export const ReportsAPI = {
  run: (type, params) => unwrap(api.get(`/reports/${type}`, { params: clean(params) })),
  csv: async (type, params) => {
    const res = await api.get(`/reports/${type}`, { params: { ...clean(params), format: 'csv' }, responseType: 'blob' });
    return res.data;
  },
};
export const LogsAPI = { list: list('/activity-logs') };
