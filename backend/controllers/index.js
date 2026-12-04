// Thin HTTP layer: parse request -> call service -> shape response. Business rules live in services/.
const asyncHandler = require('../utils/asyncHandler');
const { ok, created } = require('../utils/response');
const { toCsv } = require('../utils/csv');
const ApiError = require('../utils/ApiError');

const auth = require('../services/authService');
const users = require('../services/usersService');
const members = require('../services/membersService');
const trainers = require('../services/trainersService');
const plans = require('../services/plansService');
const discounts = require('../services/discountsService');
const subs = require('../services/subscriptionsService');
const payments = require('../services/paymentsService');
const attendance = require('../services/attendanceService');
const classes = require('../services/classesService');
const equipment = require('../services/equipmentService');
const notifications = require('../services/notificationService');
const dashboard = require('../services/dashboardService');
const reports = require('../services/reportsService');
const activity = require('../services/activityService');

const h = (fn) => asyncHandler(fn);
const paged = (res, { rows, meta }) => ok(res, rows, meta);

module.exports = {
  auth: {
    login: h(async (req, res) => { const r = await auth.login(req.body.email, req.body.password); await activity.log({ id: r.user.id }, 'auth.login', 'user', r.user.id, null, req); ok(res, r); }),
    register: h(async (req, res) => created(res, await auth.register(req.body))),
    me: h(async (req, res) => ok(res, await auth.profile(req.user.id))),
    refresh: h(async (req, res) => ok(res, await auth.refresh(req.user.id))),
    logout: h(async (req, res) => { await activity.log(req.user, 'auth.logout', 'user', req.user.id, null, req); ok(res, { message: 'Signed out' }); }),
    updateProfile: h(async (req, res) => ok(res, await auth.updateProfile(req.user.id, req.body))),
    changePassword: h(async (req, res) => { const r = await auth.changePassword(req.user.id, req.body.current_password, req.body.new_password); await activity.log(req.user, 'auth.change_password', 'user', req.user.id, null, req); ok(res, r); }),
    forgot: h(async (req, res) => ok(res, await auth.forgotPassword(req.body.email))),
    reset: h(async (req, res) => ok(res, await auth.resetPassword(req.body.token, req.body.password))),
  },
  users: {
    list: h(async (req, res) => paged(res, await users.list(req.query))),
    get: h(async (req, res) => ok(res, await users.get(req.params.id))),
    create: h(async (req, res) => { const u = await users.create(req.user, req.body); await activity.log(req.user, 'user.create', 'user', u.id, { role: u.role }, req); created(res, u); }),
    update: h(async (req, res) => { const u = await users.update(req.user, req.params.id, req.body); await activity.log(req.user, 'user.update', 'user', u.id, { fields: Object.keys(req.body).filter((k) => k !== 'password') }, req); ok(res, u); }),
    remove: h(async (req, res) => { const u = await users.deactivate(req.user, req.params.id); await activity.log(req.user, 'user.deactivate', 'user', u.id, null, req); ok(res, u); }),
  },
  members: {
    list: h(async (req, res) => paged(res, await members.list(req.user, req.query))),
    get: h(async (req, res) => ok(res, await members.get(req.user, req.params.id))),
    create: h(async (req, res) => { const m = await members.create(req.user, req.body, req.file); await activity.log(req.user, 'member.create', 'member', m.id, { name: m.full_name }, req); created(res, m); }),
    update: h(async (req, res) => { const m = await members.update(req.user, req.params.id, req.body, req.file); await activity.log(req.user, 'member.update', 'member', m.id, { fields: Object.keys(req.body).filter((k) => k !== 'password') }, req); ok(res, m); }),
    remove: h(async (req, res) => { const r = await members.remove(req.user, req.params.id, req.query.permanent); await activity.log(req.user, r.deleted ? 'member.delete' : 'member.deactivate', 'member', Number(req.params.id), null, req); ok(res, r); }),
    history: (table) => h(async (req, res) => paged(res, await members.history(req.user, req.params.id, table, req.query))),
  },
  trainers: {
    list: h(async (req, res) => paged(res, await trainers.list(req.user, req.query))),
    get: h(async (req, res) => ok(res, await trainers.get(req.user, req.params.id))),
    create: h(async (req, res) => { const t = await trainers.create(req.user, req.body, req.file); await activity.log(req.user, 'trainer.create', 'trainer', t.id, { name: t.full_name }, req); created(res, t); }),
    update: h(async (req, res) => { const t = await trainers.update(req.user, req.params.id, req.body, req.file); await activity.log(req.user, 'trainer.update', 'trainer', t.id, null, req); ok(res, t); }),
    remove: h(async (req, res) => { const r = await trainers.remove(req.user, req.params.id, req.query.permanent); await activity.log(req.user, r.deleted ? 'trainer.delete' : 'trainer.deactivate', 'trainer', Number(req.params.id), null, req); ok(res, r); }),
    members: h(async (req, res) => ok(res, await trainers.listMembers(req.user, req.params.id))),
    assign: h(async (req, res) => ok(res, await trainers.assignMembers(req.user, req.params.id, req.body.member_ids))),
    unassign: h(async (req, res) => { await trainers.unassignMember(req.user, req.params.id, req.params.memberId); ok(res, { removed: true }); }),
    availability: h(async (req, res) => ok(res, await trainers.getAvailability(req.user, req.params.id))),
    setAvailability: h(async (req, res) => ok(res, await trainers.setAvailability(req.user, req.params.id, req.body.slots))),
    schedule: h(async (req, res) => ok(res, await trainers.schedule(req.user, req.params.id))),
  },
  plans: {
    list: h(async (req, res) => paged(res, await plans.list(req.user, req.query))),
    get: h(async (req, res) => ok(res, await plans.get(req.params.id))),
    create: h(async (req, res) => { const p = await plans.create(req.body); await activity.log(req.user, 'plan.create', 'plan', p.id, { name: p.name }, req); created(res, p); }),
    update: h(async (req, res) => { const p = await plans.update(req.params.id, req.body); await activity.log(req.user, 'plan.update', 'plan', p.id, null, req); ok(res, p); }),
    remove: h(async (req, res) => { const r = await plans.remove(req.params.id); await activity.log(req.user, 'plan.remove', 'plan', Number(req.params.id), r, req); ok(res, r); }),
  },
  discounts: {
    list: h(async (req, res) => paged(res, await discounts.list(req.query))),
    get: h(async (req, res) => ok(res, await discounts.get(req.params.id))),
    create: h(async (req, res) => { const d = await discounts.create(req.body); await activity.log(req.user, 'discount.create', 'discount', d.id, { code: d.code }, req); created(res, d); }),
    update: h(async (req, res) => { const d = await discounts.update(req.params.id, req.body); await activity.log(req.user, 'discount.update', 'discount', d.id, null, req); ok(res, d); }),
    remove: h(async (req, res) => { const r = await discounts.remove(req.params.id); await activity.log(req.user, 'discount.remove', 'discount', Number(req.params.id), r, req); ok(res, r); }),
    validate: h(async (req, res) => { const r = await discounts.validateCode(req.body.code, req.body.plan_id); ok(res, { code: r.discount.code, name: r.discount.name, type: r.discount.type, value: r.discount.value, price: r.price, discount_amount: r.discount_amount, final_price: r.final_price }); }),
  },
  subscriptions: {
    list: h(async (req, res) => paged(res, await subs.list(req.user, req.query))),
    expiring: h(async (req, res) => ok(res, await subs.expiring(req.query.days))),
    get: h(async (req, res) => ok(res, await subs.get(req.user, req.params.id))),
    create: h(async (req, res) => created(res, await subs.create(req.user, req.body, req))),
    renew: h(async (req, res) => created(res, await subs.renew(req.user, req.params.id, req.body, req))),
    freeze: h(async (req, res) => ok(res, await subs.freeze(req.user, req.params.id, req.body, req))),
    unfreeze: h(async (req, res) => ok(res, await subs.unfreeze(req.user, req.params.id, req))),
    cancel: h(async (req, res) => ok(res, await subs.cancel(req.user, req.params.id, req))),
  },
  payments: {
    list: h(async (req, res) => paged(res, await payments.list(req.user, req.query))),
    summary: h(async (req, res) => ok(res, await payments.summary(req.query))),
    get: h(async (req, res) => ok(res, await payments.get(req.user, req.params.id))),
    create: h(async (req, res) => created(res, await payments.create(req.user, req.body, req))),
    refund: h(async (req, res) => created(res, await payments.refund(req.user, req.params.id, req.body, req))),
  },
  attendance: {
    list: h(async (req, res) => paged(res, await attendance.list(req.user, req.query))),
    stats: h(async (req, res) => ok(res, await attendance.stats(req.query))),
    checkIn: h(async (req, res) => created(res, await attendance.checkIn(req.user, req.body, req))),
    checkOut: h(async (req, res) => ok(res, await attendance.checkOut(req.user, req.body, req))),
  },
  classes: {
    list: h(async (req, res) => paged(res, await classes.list(req.query))),
    get: h(async (req, res) => ok(res, await classes.get(req.params.id))),
    create: h(async (req, res) => { const c = await classes.create(req.body); await activity.log(req.user, 'class.create', 'class', c.id, { name: c.name }, req); created(res, c); }),
    update: h(async (req, res) => { const c = await classes.update(req.params.id, req.body); await activity.log(req.user, 'class.update', 'class', c.id, null, req); ok(res, c); }),
    remove: h(async (req, res) => { const r = await classes.remove(req.params.id); await activity.log(req.user, 'class.remove', 'class', Number(req.params.id), r, req); ok(res, r); }),
    classSessions: h(async (req, res) => paged(res, await classes.listSessions(req.user, req.query, req.params.id))),
    createSessions: h(async (req, res) => created(res, await classes.createSessions(req.user, req.params.id, req.body, req))),
    sessions: h(async (req, res) => paged(res, await classes.listSessions(req.user, req.query))),
    updateSession: h(async (req, res) => ok(res, await classes.updateSession(req.user, req.params.id, req.body, req))),
    cancelSession: h(async (req, res) => ok(res, await classes.cancelSession(req.user, req.params.id, req))),
    book: h(async (req, res) => created(res, await classes.book(req.user, req.params.id, req.body, req))),
    sessionBookings: h(async (req, res) => ok(res, await classes.listBookings(req.user, req.params.id))),
    cancelBooking: h(async (req, res) => { await classes.cancelBooking(req.user, req.params.id, req); ok(res, { cancelled: true }); }),
    markBooking: h(async (req, res) => ok(res, await classes.markBooking(req.user, req.params.id, req.body, req))),
  },
  equipment: {
    list: h(async (req, res) => paged(res, await equipment.list(req.query))),
    get: h(async (req, res) => ok(res, await equipment.get(req.params.id))),
    create: h(async (req, res) => { const e = await equipment.create(req.body, req.file); await activity.log(req.user, 'equipment.create', 'equipment', e.id, { name: e.name }, req); created(res, e); }),
    update: h(async (req, res) => { const e = await equipment.update(req.params.id, req.body, req.file); await activity.log(req.user, 'equipment.update', 'equipment', e.id, null, req); ok(res, e); }),
    remove: h(async (req, res) => { await equipment.remove(req.params.id); await activity.log(req.user, 'equipment.delete', 'equipment', Number(req.params.id), null, req); ok(res, { deleted: true }); }),
    categories: h(async (req, res) => ok(res, await equipment.categories())),
    createCategory: h(async (req, res) => created(res, await equipment.createCategory(req.body))),
    maintenanceAll: h(async (req, res) => paged(res, await equipment.listMaintenance(req.query))),
    maintenance: h(async (req, res) => paged(res, await equipment.listMaintenance(req.query, req.params.id))),
    createMaintenance: h(async (req, res) => created(res, await equipment.createMaintenance(req.user, req.params.id, req.body))),
    completeMaintenance: h(async (req, res) => ok(res, await equipment.completeMaintenance(req.user, req.params.id, req.body))),
    cancelMaintenance: h(async (req, res) => { await equipment.cancelMaintenance(req.params.id); ok(res, { cancelled: true }); }),
  },
  notifications: {
    list: h(async (req, res) => paged(res, await notifications.listForUser(req.user.id, req.query))),
    unread: h(async (req, res) => ok(res, { unread: await notifications.unreadCount(req.user.id) })),
    read: h(async (req, res) => { await notifications.markRead(req.user.id, req.params.id); ok(res, { read: true }); }),
    readAll: h(async (req, res) => { await notifications.markAllRead(req.user.id); ok(res, { read: true }); }),
    remove: h(async (req, res) => { await notifications.remove(req.user.id, req.params.id); ok(res, { deleted: true }); }),
    broadcast: h(async (req, res) => { const n = await notifications.broadcast(req.body); await activity.log(req.user, 'notification.broadcast', 'notification', null, { recipients: n }, req); created(res, { recipients: n }); }),
  },
  dashboard: {
    stats: h(async (req, res) => ok(res, await dashboard.stats())),
    my: h(async (req, res) => ok(res, await dashboard.myOverview(req.user))),
  },
  reports: {
    run: (type) => h(async (req, res) => {
      const result = await reports[type](req.query);
      if (req.query.format === 'csv') {
        const csv = toCsv(result.rows, result.columns.map((k) => ({ key: k, label: k })));
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${type}-report-${result.from}_${result.to}.csv"`);
        return res.send(csv);
      }
      return ok(res, result);
    }),
  },
  logs: { list: h(async (req, res) => paged(res, await activity.list(req.query))) },
  ApiError,
};
