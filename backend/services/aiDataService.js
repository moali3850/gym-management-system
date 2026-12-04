
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES, hasPermission } = require('../config/permissions');
const { scopeMemberColumn } = require('./access');

const LIMIT = 20;

/**
 * Check whether the authenticated user has a specific permission.
 */
function can(user, permission) {
  if (!user || !user.role) return false;
  return hasPermission(user.role, permission);
}

/**
 * Build a safe member-level SQL scope using access.js.
 * Column names must always be internal constants, never user input.
 */
function buildMemberScope(user, column = 'm.id') {
  const conditions = [];
  const params = [];

  const whereBuilder = {
  add(condition, ...values) {
    conditions.push(condition);
    params.push(...values);
  },
};

  scopeMemberColumn(user, whereBuilder, column);

  return {
    sql: conditions.length ? conditions.join(' AND ') : '1 = 1',
    params,
  };
}

/**
 * Execute a query only when the user has the required permission.
 */
async function getIfAllowed(user, permission, sql, params = []) {
  if (!can(user, permission)) return [];

  return query(sql, params);
}

/**
 * Get only the data the authenticated user is allowed to see.
 *
 * Never accepts a user ID, member ID, or trainer ID
 * from the AI message or frontend.
 */
async function getAiData(user) {
  if (!user || !user.id || !Object.values(ROLES).includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Invalid authenticated user');
  }

  const data = {};

  // 1. MEMBERS
  // Members see themselves.
  // Trainers see assigned members.
  // Staff see members according to members:read.
  if (can(user, 'members:read')) {
    const scope = buildMemberScope(user, 'm.id');

    data.members = await query(
      `SELECT
         m.id,
         m.member_code,
         m.full_name,
         m.status,
         m.join_date
       FROM members m
       WHERE ${scope.sql}
       ORDER BY m.created_at DESC
       LIMIT ${LIMIT}`,
      scope.params
    );
  }

  // 2. SUBSCRIPTIONS
  if (can(user, 'subscriptions:read')) {
    const scope = buildMemberScope(user, 's.member_id');

    data.subscriptions = await query(
      `SELECT
         s.member_id,
         p.name AS plan_name,
         s.start_date,
         s.end_date,
         s.status
       FROM subscriptions s
       INNER JOIN subscription_plans p ON p.id = s.plan_id
       WHERE ${scope.sql}
       ORDER BY s.created_at DESC
       LIMIT ${LIMIT}`,
      scope.params
    );
  }

  // 3. PAYMENTS
  // Trainers cannot access payments.
  if (can(user, 'payments:read')) {
    const scope = buildMemberScope(user, 'p.member_id');

    data.payments = await query(
      `SELECT
         p.member_id,
         p.type,
         p.amount,
         p.method,
         p.status,
         p.paid_at
       FROM payments p
       WHERE ${scope.sql}
       ORDER BY p.paid_at DESC
       LIMIT ${LIMIT}`,
      scope.params
    );
  }

  // 4. ATTENDANCE
  if (can(user, 'attendance:read')) {
    const scope = buildMemberScope(user, 'a.member_id');

    data.attendance = await query(
      `SELECT
         a.member_id,
         a.check_in_date,
         a.check_in_at,
         a.check_out_at
       FROM attendance a
       WHERE ${scope.sql}
       ORDER BY a.check_in_at DESC
       LIMIT ${LIMIT}`,
      scope.params
    );
  }

  // 5. SUBSCRIPTION PLANS
  if (can(user, 'plans:read')) {
    data.plans = await query(
      `SELECT
         id,
         name,
         description,
         duration_days,
         price,
         features
       FROM subscription_plans
       WHERE is_active = 1
       ORDER BY price ASC
       LIMIT ${LIMIT}`
    );
  }

  // 6. TRAINERS
  if (can(user, 'trainers:read')) {
    if (user.role === ROLES.TRAINER) {
      // A trainer sees only their own profile.
      data.trainers = user.trainerId
        ? await query(
            `SELECT
               id,
               full_name,
               specialization,
               status
             FROM trainers
             WHERE id = ?
             LIMIT 1`,
            [user.trainerId]
          )
        : [];
    } else {
      // Staff can see trainer profiles, never salaries.
      data.trainers = await query(
        `SELECT
           id,
           full_name,
           specialization,
           status
         FROM trainers
         ORDER BY full_name ASC
         LIMIT ${LIMIT}`
      );
    }
  }

  // 7. CLASSES
  if (can(user, 'classes:read')) {
    if (user.role === ROLES.TRAINER) {
      data.classes = user.trainerId
        ? await query(
            `SELECT
               c.id,
               c.name,
               c.description,
               c.capacity,
               c.duration_minutes,
               c.location,
               c.is_active
             FROM classes c
             WHERE c.trainer_id = ?
               AND c.is_active = 1
             ORDER BY c.name ASC
             LIMIT ${LIMIT}`,
            [user.trainerId]
          )
        : [];
    } else {
      data.classes = await query(
        `SELECT
           c.id,
           c.name,
           c.description,
           c.capacity,
           c.duration_minutes,
           c.location,
           c.is_active
         FROM classes c
         WHERE c.is_active = 1
         ORDER BY c.name ASC
         LIMIT ${LIMIT}`
      );
    }
  }

  // 8. CLASS BOOKINGS
  if (can(user, 'bookings:read')) {
    const scope = buildMemberScope(user, 'b.member_id');

    data.bookings = await query(
      `SELECT
         b.member_id,
         c.name AS class_name,
         s.start_at,
         s.end_at,
         b.status
       FROM class_bookings b
       INNER JOIN class_sessions s ON s.id = b.session_id
       INNER JOIN classes c ON c.id = s.class_id
       WHERE ${scope.sql}
       ORDER BY s.start_at DESC
       LIMIT ${LIMIT}`,
      scope.params
    );
  }

  // 9. EQUIPMENT
  if (can(user, 'equipment:read')) {
    data.equipment = await query(
      `SELECT
         id,
         name,
         location,
         \`condition\`,
         status,
         last_maintenance_date,
         next_maintenance_date
       FROM equipment
       ORDER BY name ASC
       LIMIT ${LIMIT}`
    );
  }

  // 10. DISCOUNTS
  if (can(user, 'discounts:read')) {
    data.discounts = await query(
      `SELECT
         code,
         name,
         type,
         value,
         start_date,
         end_date,
         is_active
       FROM discounts
       WHERE is_active = 1
       LIMIT ${LIMIT}`
    );
  }

  // 11. ADMINISTRATIVE SUMMARY
  // Only Admin and Super Admin have reports:view.
  if (can(user, 'reports:view')) {
    const [memberStats, subscriptionStats, paymentStats] =
      await Promise.all([
        query(
          `SELECT
             COUNT(*) AS total_members,
             SUM(status = 'active') AS active_members,
             SUM(status = 'inactive') AS inactive_members,
             SUM(status = 'suspended') AS suspended_members
           FROM members`
        ),
        query(
          `SELECT
             COUNT(*) AS total_subscriptions,
             SUM(status = 'active') AS active_subscriptions,
             SUM(status = 'expired') AS expired_subscriptions
           FROM subscriptions`
        ),
        query(
          `SELECT
             COUNT(*) AS total_payments,
             COALESCE(SUM(CASE
               WHEN type = 'payment' AND status = 'paid'
               THEN amount ELSE 0 END), 0) AS total_paid
           FROM payments`
        ),
      ]);

    data.administrativeSummary = {
      members: memberStats[0],
      subscriptions: subscriptionStats[0],
      payments: paymentStats[0],
    };
  }

  return {
    userRole: user.role,
    language: user.language || 'en',
    data,
  };
}

module.exports = {
  getAiData,
  can,
  buildMemberScope,
};
