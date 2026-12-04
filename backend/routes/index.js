const router = require('express').Router();
const c = require('../controllers');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const { imageUpload } = require('../middleware/upload');
const S = require('../validators/schemas');
const { idParam, Joi, id } = require('../validators/common');

const idp = validate({ params: idParam });
const A = authorize;
const memberPhoto = imageUpload('members');
const trainerPhoto = imageUpload('trainers');
const equipmentImage = imageUpload('equipment', 'image');

const { chat } = require('../controllers/chatController');
const { chatLimiter } = require('../middleware/rateLimit');

router.get('/health', (req, res) => res.json({ success: true, data: { status: 'ok', time: new Date().toISOString() } }));

// ---------- auth (public) ----------
router.post('/auth/login', authLimiter, validate({ body: S.auth.login }), c.auth.login);
router.post('/auth/register', authLimiter, validate({ body: S.auth.register }), c.auth.register);
router.post('/auth/forgot-password', authLimiter, validate({ body: S.auth.forgot }), c.auth.forgot);
router.post('/auth/reset-password', authLimiter, validate({ body: S.auth.reset }), c.auth.reset);

// Everything below requires a valid token.
router.use(authenticate);
router.post('/chat', chatLimiter, chat);

router.get('/auth/me', c.auth.me);
router.put('/auth/me', validate({ body: S.auth.profile }), c.auth.updateProfile);
router.post('/auth/refresh', c.auth.refresh);
router.post('/auth/logout', c.auth.logout);
router.post('/auth/change-password', authLimiter, validate({ body: S.auth.changePassword }), c.auth.changePassword);

// ---------- dashboard ----------
router.get('/dashboard/stats', A('dashboard:view'), c.dashboard.stats);
router.get('/dashboard/my', A('dashboard:my'), c.dashboard.my);

// ---------- users ----------
router.get('/users', A('users:read'), validate({ query: S.users.list }), c.users.list);
router.post('/users', A('users:write'), validate({ body: S.users.create }), c.users.create);
router.get('/users/:id', A('users:read'), idp, c.users.get);
router.put('/users/:id', A('users:write'), idp, validate({ body: S.users.update }), c.users.update);
router.delete('/users/:id', A('users:write'), idp, c.users.remove);

// ---------- members ----------
router.get('/members', A('members:read'), validate({ query: S.members.list }), c.members.list);
router.post('/members', A('members:write'), memberPhoto, validate({ body: S.members.create }), c.members.create);
router.get('/members/:id', A('members:read'), idp, c.members.get);
router.put('/members/:id', A('members:write'), memberPhoto, idp, validate({ body: S.members.update }), c.members.update);
router.delete('/members/:id', A('members:delete'), idp, validate({ query: S.members.remove }), c.members.remove);
router.get('/members/:id/attendance', A('attendance:read'), idp, validate({ query: S.members.history }), c.members.history('attendance'));
router.get('/members/:id/subscriptions', A('subscriptions:read'), idp, validate({ query: S.members.history }), c.members.history('subscriptions'));
router.get('/members/:id/payments', A('payments:read'), idp, validate({ query: S.members.history }), c.members.history('payments'));

// ---------- trainers ----------
router.get('/trainers', A('trainers:read'), validate({ query: S.trainers.list }), c.trainers.list);
router.post('/trainers', A('trainers:write'), trainerPhoto, validate({ body: S.trainers.create }), c.trainers.create);
router.get('/trainers/:id', A('trainers:read'), idp, c.trainers.get);
router.put('/trainers/:id', A('trainers:write'), trainerPhoto, idp, validate({ body: S.trainers.update }), c.trainers.update);
router.delete('/trainers/:id', A('trainers:write'), idp, validate({ query: S.members.remove }), c.trainers.remove);
router.get('/trainers/:id/members', A('trainers:read'), idp, c.trainers.members);
router.post('/trainers/:id/members', A('trainers:write'), idp, validate({ body: S.trainers.assign }), c.trainers.assign);
router.delete('/trainers/:id/members/:memberId', A('trainers:write'), validate({ params: Joi.object({ id: id.required(), memberId: id.required() }) }), c.trainers.unassign);
router.get('/trainers/:id/availability', A('trainers:read'), idp, c.trainers.availability);
router.put('/trainers/:id/availability', A('trainers:write'), idp, validate({ body: S.trainers.availability }), c.trainers.setAvailability);
router.get('/trainers/:id/schedule', A('trainers:read'), idp, c.trainers.schedule);

// ---------- plans ----------
router.get('/plans', A('plans:read'), validate({ query: S.plans.list }), c.plans.list);
router.post('/plans', A('plans:write'), validate({ body: S.plans.create }), c.plans.create);
router.get('/plans/:id', A('plans:read'), idp, c.plans.get);
router.put('/plans/:id', A('plans:write'), idp, validate({ body: S.plans.update }), c.plans.update);
router.delete('/plans/:id', A('plans:write'), idp, c.plans.remove);

// ---------- discounts ----------
router.get('/discounts', A('discounts:read'), validate({ query: S.discounts.list }), c.discounts.list);
router.post('/discounts/validate', A('subscriptions:write'), validate({ body: S.discounts.validate }), c.discounts.validate);
router.post('/discounts', A('discounts:write'), validate({ body: S.discounts.create }), c.discounts.create);
router.get('/discounts/:id', A('discounts:read'), idp, c.discounts.get);
router.put('/discounts/:id', A('discounts:write'), idp, validate({ body: S.discounts.update }), c.discounts.update);
router.delete('/discounts/:id', A('discounts:write'), idp, c.discounts.remove);

// ---------- subscriptions ----------
router.get('/subscriptions', A('subscriptions:read'), validate({ query: S.subscriptions.list }), c.subscriptions.list);
router.get('/subscriptions/expiring', A('subscriptions:write'), validate({ query: S.subscriptions.expiring }), c.subscriptions.expiring);
router.post('/subscriptions', A('subscriptions:write'), validate({ body: S.subscriptions.create }), c.subscriptions.create);
router.get('/subscriptions/:id', A('subscriptions:read'), idp, c.subscriptions.get);
router.post('/subscriptions/:id/renew', A('subscriptions:write'), idp, validate({ body: S.subscriptions.renew }), c.subscriptions.renew);
router.post('/subscriptions/:id/freeze', A('subscriptions:write'), idp, validate({ body: S.subscriptions.freeze }), c.subscriptions.freeze);
router.post('/subscriptions/:id/unfreeze', A('subscriptions:write'), idp, c.subscriptions.unfreeze);
router.post('/subscriptions/:id/cancel', A('subscriptions:write'), idp, c.subscriptions.cancel);

// ---------- payments ----------
router.get('/payments', A('payments:read'), validate({ query: S.payments.list }), c.payments.list);
router.get('/payments/summary', A('reports:view', 'payments:write'), validate({ query: S.payments.summary }), c.payments.summary);
router.post('/payments', A('payments:write'), validate({ body: S.payments.create }), c.payments.create);
router.get('/payments/:id', A('payments:read'), idp, c.payments.get);
router.post('/payments/:id/refund', A('payments:refund'), idp, validate({ body: S.payments.refund }), c.payments.refund);

// ---------- attendance ----------
router.get('/attendance', A('attendance:read'), validate({ query: S.attendance.list }), c.attendance.list);
router.get('/attendance/stats', A('attendance:write'), validate({ query: S.attendance.stats }), c.attendance.stats);
router.post('/attendance/check-in', A('attendance:write'), validate({ body: S.attendance.action }), c.attendance.checkIn);
router.post('/attendance/check-out', A('attendance:write'), validate({ body: S.attendance.action }), c.attendance.checkOut);

// ---------- classes, sessions, bookings ----------
router.get('/classes', A('classes:read'), validate({ query: S.classes.list }), c.classes.list);
router.post('/classes', A('classes:write'), validate({ body: S.classes.create }), c.classes.create);
router.get('/classes/:id', A('classes:read'), idp, c.classes.get);
router.put('/classes/:id', A('classes:write'), idp, validate({ body: S.classes.update }), c.classes.update);
router.delete('/classes/:id', A('classes:write'), idp, c.classes.remove);
router.get('/classes/:id/sessions', A('classes:read'), idp, validate({ query: S.classes.sessionList }), c.classes.classSessions);
router.post('/classes/:id/sessions', A('classes:write'), idp, validate({ body: S.classes.sessionCreate }), c.classes.createSessions);
router.get('/sessions', A('classes:read'), validate({ query: S.classes.sessionList }), c.classes.sessions);
router.put('/sessions/:id', A('classes:write'), idp, validate({ body: S.classes.sessionUpdate }), c.classes.updateSession);
router.post('/sessions/:id/cancel', A('classes:write'), idp, c.classes.cancelSession);
router.get('/sessions/:id/bookings', A('bookings:read'), idp, c.classes.sessionBookings);
router.post('/sessions/:id/bookings', A('bookings:write'), idp, validate({ body: S.classes.book }), c.classes.book);
router.delete('/bookings/:id', A('bookings:write'), idp, c.classes.cancelBooking);
router.patch('/bookings/:id/attendance', A('bookings:mark'), idp, validate({ body: S.classes.mark }), c.classes.markBooking);

// ---------- equipment ----------
router.get('/equipment', A('equipment:read'), validate({ query: S.equipment.list }), c.equipment.list);
router.post('/equipment', A('equipment:write'), equipmentImage, validate({ body: S.equipment.create }), c.equipment.create);
router.get('/equipment/categories', A('equipment:read'), c.equipment.categories);
router.post('/equipment/categories', A('equipment:write'), validate({ body: S.equipment.category }), c.equipment.createCategory);
router.get('/equipment/maintenance', A('equipment:read'), validate({ query: S.equipment.maintList }), c.equipment.maintenanceAll);
router.put('/equipment/maintenance/:id/complete', A('equipment:write'), idp, validate({ body: S.equipment.maintComplete }), c.equipment.completeMaintenance);
router.delete('/equipment/maintenance/:id', A('equipment:write'), idp, c.equipment.cancelMaintenance);
router.get('/equipment/:id', A('equipment:read'), idp, c.equipment.get);
router.put('/equipment/:id', A('equipment:write'), equipmentImage, idp, validate({ body: S.equipment.update }), c.equipment.update);
router.delete('/equipment/:id', A('equipment:write'), idp, c.equipment.remove);
router.get('/equipment/:id/maintenance', A('equipment:read'), idp, validate({ query: S.equipment.maintList }), c.equipment.maintenance);
router.post('/equipment/:id/maintenance', A('equipment:write'), idp, validate({ body: S.equipment.maintCreate }), c.equipment.createMaintenance);

// ---------- notifications (always the caller's own) ----------
router.get('/notifications', validate({ query: S.notifications.list }), c.notifications.list);
router.get('/notifications/unread-count', c.notifications.unread);
router.post('/notifications/read-all', c.notifications.readAll);
router.post('/notifications/broadcast', A('notifications:broadcast'), validate({ body: S.notifications.broadcast }), c.notifications.broadcast);
router.patch('/notifications/:id/read', idp, c.notifications.read);
router.delete('/notifications/:id', idp, c.notifications.remove);

// ---------- reports ----------
for (const type of ['members', 'attendance', 'revenue', 'subscriptions', 'trainers', 'classes', 'equipment']) {
  router.get(`/reports/${type}`, A('reports:view'), validate({ query: S.reports.query }), c.reports.run(type));
}

// ---------- activity log ----------
router.get('/activity-logs', A('activity:read'), validate({ query: S.logs.list }), c.logs.list);

module.exports = router;
