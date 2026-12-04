// Single source of truth for role based access control (RBAC).
// Row-level rules (members only see their own data, trainers only their assigned members)
// are enforced in the services on top of these permissions.
const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  RECEPTIONIST: 'receptionist',
  TRAINER: 'trainer',
  MEMBER: 'member',
};
const { SUPER_ADMIN: SA, ADMIN: AD, RECEPTIONIST: RE, TRAINER: TR, MEMBER: ME } = ROLES;

const PERMISSIONS = {
  'dashboard:view': [SA, AD, RE],
  'dashboard:my': [TR, ME],
  'users:read': [SA, AD],
  'users:write': [SA, AD],
  'members:read': [SA, AD, RE, TR, ME], // trainer: assigned only, member: self only
  'members:write': [SA, AD, RE],
  'members:delete': [SA, AD],
  'trainers:read': [SA, AD, RE, TR],
  'trainers:write': [SA, AD],
  'trainers:salary': [SA, AD],
  'plans:read': [SA, AD, RE, TR, ME],
  'plans:write': [SA, AD],
  'discounts:read': [SA, AD, RE],
  'discounts:write': [SA, AD],
  'subscriptions:read': [SA, AD, RE, TR, ME],
  'subscriptions:write': [SA, AD, RE],
  'payments:read': [SA, AD, RE, ME],
  'payments:write': [SA, AD, RE],
  'payments:refund': [SA, AD],
  'attendance:read': [SA, AD, RE, TR, ME],
  'attendance:write': [SA, AD, RE],
  'classes:read': [SA, AD, RE, TR, ME],
  'classes:write': [SA, AD],
  'bookings:write': [SA, AD, RE, ME],
  'bookings:read': [SA, AD, RE, TR, ME],
  'bookings:mark': [SA, AD, RE, TR],
  'equipment:read': [SA, AD, RE, TR],
  'equipment:write': [SA, AD],
  'reports:view': [SA, AD],
  'notifications:broadcast': [SA, AD],
  'activity:read': [SA],
};

const STAFF_ROLES = [SA, AD, RE];

function hasPermission(role, permission) {
  return (PERMISSIONS[permission] || []).includes(role);
}
function permissionsForRole(role) {
  return Object.keys(PERMISSIONS).filter((p) => PERMISSIONS[p].includes(role));
}

module.exports = { ROLES, PERMISSIONS, STAFF_ROLES, hasPermission, permissionsForRole };
