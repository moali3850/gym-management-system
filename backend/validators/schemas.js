const { Joi, password, id, day, money, phone, email, bool, listQuery } = require('./common');
const empty = (s) => s.allow('', null);
const str = (max) => Joi.string().trim().max(max);

// ---- auth ----
const auth = {
  login: Joi.object({ email: email.required(), password: Joi.string().max(72).required() }),
  register: Joi.object({ full_name: str(150).min(2).required(), email: email.required(), password: password.required(), phone, gender: Joi.string().valid('male', 'female').allow(null, ''), date_of_birth: empty(day) }),
  forgot: Joi.object({ email: email.required() }),
  reset: Joi.object({ token: Joi.string().hex().length(64).required(), password: password.required() }),
  changePassword: Joi.object({ current_password: Joi.string().max(72).required(), new_password: password.required() }),
  profile: Joi.object({ full_name: str(150).min(2), phone, language: Joi.string().valid('en', 'ar') }),
};

// ---- users (staff accounts only; trainers & members are created through their own endpoints) ----
const users = {
  list: Joi.object({ ...listQuery, role: Joi.string().valid('super_admin', 'admin', 'receptionist', 'trainer', 'member'), active: bool }),
  create: Joi.object({ full_name: str(150).min(2).required(), email: email.required(), password: password.required(), phone, role: Joi.string().valid('super_admin', 'admin', 'receptionist').required(), language: Joi.string().valid('en', 'ar') }),
  update: Joi.object({ full_name: str(150).min(2), email, phone, role: Joi.string().valid('super_admin', 'admin', 'receptionist'), is_active: bool, password, language: Joi.string().valid('en', 'ar') }).min(1),
};

// ---- members ----
const memberFields = {
  full_name: str(150).min(2), email: empty(email), phone, gender: Joi.string().valid('male', 'female').allow(null, ''),
  date_of_birth: empty(day), address: empty(str(255)), emergency_contact_name: empty(str(150)), emergency_contact_phone: phone,
  status: Joi.string().valid('active', 'inactive', 'suspended'), join_date: day, notes: empty(Joi.string().max(2000)), password,
};
const members = {
  list: Joi.object({ ...listQuery, status: Joi.string().valid('active', 'inactive', 'suspended'), membership: Joi.string().valid('active', 'frozen', 'expired', 'none'), trainer_id: id, gender: Joi.string().valid('male', 'female') }),
  create: Joi.object({ ...memberFields, full_name: memberFields.full_name.required() }),
  update: Joi.object(memberFields).min(1),
  remove: Joi.object({ permanent: bool.default(false) }),
  history: Joi.object({ page: listQuery.page, limit: listQuery.limit }),
};

// ---- trainers ----
const trainerFields = {
  full_name: str(150).min(2), email: email, phone, specialization: empty(str(150)), bio: empty(Joi.string().max(2000)),
  salary: Joi.number().precision(2).min(0).max(99999999).allow('', null), hire_date: empty(day), status: Joi.string().valid('active', 'inactive'), password,
};
const trainers = {
  list: Joi.object({ ...listQuery, status: Joi.string().valid('active', 'inactive') }),
  create: Joi.object({ ...trainerFields, full_name: trainerFields.full_name.required(), email: email.required(), password: password.required() }),
  update: Joi.object(trainerFields).min(1),
  assign: Joi.object({ member_ids: Joi.array().items(id).min(1).max(200).required() }),
  availability: Joi.object({ slots: Joi.array().max(50).items(Joi.object({ day_of_week: Joi.number().integer().min(0).max(6).required(), start_time: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).required(), end_time: Joi.string().pattern(/^\d{2}:\d{2}(:\d{2})?$/).required() })).required() }),
};

// ---- plans / discounts ----
const planFields = { name: str(120).min(2), description: empty(Joi.string().max(2000)), duration_days: Joi.number().integer().min(1).max(3650), price: money, features: Joi.array().items(str(120)).max(30), is_active: bool };
const plans = {
  list: Joi.object({ ...listQuery, active: bool }),
  create: Joi.object({ ...planFields, name: planFields.name.required(), duration_days: planFields.duration_days.required(), price: planFields.price.required() }),
  update: Joi.object(planFields).min(1),
};
const discountFields = {
  code: str(40).uppercase().pattern(/^[A-Z0-9_-]+$/), name: str(120), description: empty(str(255)), type: Joi.string().valid('percentage', 'fixed'),
  value: Joi.number().precision(2).positive().max(99999999), plan_id: Joi.number().integer().positive().allow(null, ''), start_date: empty(day), end_date: empty(day),
  max_uses: Joi.number().integer().min(1).allow(null, ''), is_active: bool,
};
const discounts = {
  list: Joi.object({ ...listQuery, active: bool }),
  create: Joi.object({ ...discountFields, code: discountFields.code.required(), name: discountFields.name.required(), type: discountFields.type.required(), value: discountFields.value.required() }),
  update: Joi.object(discountFields).min(1),
  validate: Joi.object({ code: discountFields.code.required(), plan_id: id.required() }),
};

// ---- subscriptions / payments ----
const paymentInput = Joi.object({ amount: Joi.number().precision(2).positive().max(99999999).required(), method: Joi.string().valid('cash', 'card', 'bank_transfer', 'online', 'other').default('cash'), reference: empty(str(100)), notes: empty(str(255)) });
const subscriptions = {
  list: Joi.object({ ...listQuery, status: Joi.string().valid('pending', 'active', 'frozen', 'expired', 'cancelled'), member_id: id, plan_id: id }),
  create: Joi.object({ member_id: id.required(), plan_id: id.required(), start_date: day, discount_code: str(40), notes: empty(str(255)), payment: paymentInput }),
  renew: Joi.object({ plan_id: id, discount_code: str(40), payment: paymentInput }),
  freeze: Joi.object({ reason: str(255).allow('', null) }),
  expiring: Joi.object({ days: Joi.number().integer().min(1).max(90).default(7) }),
};
const payments = {
  list: Joi.object({ ...listQuery, member_id: id, subscription_id: id, status: Joi.string().valid('paid', 'pending', 'failed', 'partially_refunded', 'refunded'), type: Joi.string().valid('payment', 'refund'), method: Joi.string().valid('cash', 'card', 'bank_transfer', 'online', 'other'), from: day, to: day }),
  create: Joi.object({ member_id: id.required(), subscription_id: id, amount: Joi.number().precision(2).positive().max(99999999).required(), method: Joi.string().valid('cash', 'card', 'bank_transfer', 'online', 'other').default('cash'), status: Joi.string().valid('paid', 'pending').default('paid'), reference: empty(str(100)), notes: empty(str(255)) }),
  refund: Joi.object({ amount: Joi.number().precision(2).positive().max(99999999).required(), reason: empty(str(255)) }),
  summary: Joi.object({ from: day, to: day }),
};

// ---- attendance ----
const attendance = {
  list: Joi.object({ ...listQuery, member_id: id, from: day, to: day, open: bool }),
  action: Joi.object({ member_id: id, member_code: str(20) }).or('member_id', 'member_code'),
  stats: Joi.object({ from: day, to: day }),
};

// ---- classes ----
const classFields = { name: str(120).min(2), description: empty(Joi.string().max(2000)), trainer_id: Joi.number().integer().positive().allow(null, ''), capacity: Joi.number().integer().min(1).max(500), duration_minutes: Joi.number().integer().min(5).max(480), location: empty(str(100)), is_active: bool };
const classes = {
  list: Joi.object({ ...listQuery, active: bool, trainer_id: id }),
  create: Joi.object({ ...classFields, name: classFields.name.required(), capacity: classFields.capacity.required() }),
  update: Joi.object(classFields).min(1),
  sessionCreate: Joi.object({ start_at: Joi.date().iso().required(), duration_minutes: Joi.number().integer().min(5).max(480), capacity: Joi.number().integer().min(1).max(500), repeat_weeks: Joi.number().integer().min(0).max(26).default(0) }),
  sessionUpdate: Joi.object({ start_at: Joi.date().iso(), duration_minutes: Joi.number().integer().min(5).max(480), capacity: Joi.number().integer().min(1).max(500) }).min(1),
  sessionList: Joi.object({ ...listQuery, class_id: id, from: day, to: day, status: Joi.string().valid('scheduled', 'cancelled', 'completed'), upcoming: bool }),
  book: Joi.object({ member_id: id }),
  mark: Joi.object({ status: Joi.string().valid('attended', 'no_show').required() }),
};

// ---- equipment ----
const equipmentFields = {
  name: str(150).min(2), category_id: Joi.number().integer().positive().allow(null, ''), serial_number: empty(str(100)), location: empty(str(100)),
  purchase_date: empty(day), purchase_price: Joi.number().precision(2).min(0).allow('', null), condition: Joi.string().valid('excellent', 'good', 'fair', 'poor'),
  status: Joi.string().valid('operational', 'maintenance', 'out_of_order', 'retired'), next_maintenance_date: empty(day), notes: empty(Joi.string().max(2000)),
};
const equipment = {
  list: Joi.object({ ...listQuery, status: Joi.string().valid('operational', 'maintenance', 'out_of_order', 'retired'), category_id: id, condition: Joi.string().valid('excellent', 'good', 'fair', 'poor') }),
  create: Joi.object({ ...equipmentFields, name: equipmentFields.name.required() }),
  update: Joi.object(equipmentFields).min(1),
  category: Joi.object({ name: str(100).min(2).required() }),
  maintCreate: Joi.object({ type: Joi.string().valid('scheduled', 'repair', 'inspection').default('scheduled'), description: empty(str(255)), scheduled_for: empty(day), performed_at: empty(day), cost: Joi.number().precision(2).min(0).allow('', null), performed_by: empty(str(150)), next_due_date: empty(day), status: Joi.string().valid('scheduled', 'completed').default('scheduled') }),
  maintComplete: Joi.object({ performed_at: empty(day), cost: Joi.number().precision(2).min(0).allow('', null), performed_by: empty(str(150)), next_due_date: empty(day), description: empty(str(255)) }),
  maintList: Joi.object({ ...listQuery, status: Joi.string().valid('scheduled', 'completed', 'cancelled'), equipment_id: id }),
};

// ---- notifications / reports / misc ----
const notifications = {
  list: Joi.object({ page: listQuery.page, limit: listQuery.limit, unread: bool }),
  broadcast: Joi.object({ title: str(150).required(), message: str(500).required(), roles: Joi.array().items(Joi.string().valid('super_admin', 'admin', 'receptionist', 'trainer', 'member')).min(1).default(['member']) }),
};
const reports = { query: Joi.object({ from: day, to: day, format: Joi.string().valid('json', 'csv').default('json'), status: str(30), member_id: id }) };
const logs = { list: Joi.object({ ...listQuery, entity: str(40), action: str(60), user_id: id }) };

module.exports = { auth, users, members, trainers, plans, discounts, subscriptions, payments, attendance, classes, equipment, notifications, reports, logs };
