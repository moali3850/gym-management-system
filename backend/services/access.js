const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { ROLES } = require('../config/permissions');

const isStaff = (u) => [ROLES.SUPER_ADMIN, ROLES.ADMIN, ROLES.RECEPTIONIST].includes(u.role);

/** Object-level authorization for anything that belongs to a member. */
async function assertMemberAccess(user, memberId) {
  if (isStaff(user)) return;
  if (user.role === ROLES.MEMBER) {
    if (user.memberId && Number(user.memberId) === Number(memberId)) return;
    throw new ApiError(403, 'FORBIDDEN', 'You can only access your own records');
  }
  if (user.role === ROLES.TRAINER) {
    if (user.trainerId) {
      const rows = await query('SELECT 1 FROM trainer_members WHERE trainer_id = ? AND member_id = ?', [user.trainerId, memberId]);
      if (rows.length) return;
    }
    throw new ApiError(403, 'FORBIDDEN', 'This member is not assigned to you');
  }
  throw new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action');
}

/** Adds visibility restrictions on a `member_id` column for member/trainer users. Mutates the Where builder. */
function scopeMemberColumn(user, w, column) {
  if (isStaff(user)) return;
  if (user.role === ROLES.MEMBER) { w.add(`${column} = ?`, user.memberId || 0); return; }
  if (user.role === ROLES.TRAINER) { w.add(`${column} IN (SELECT member_id FROM trainer_members WHERE trainer_id = ?)`, user.trainerId || 0); return; }
  w.add('1 = 0');
}

async function requireMember(memberId, conn = null, lock = false) {
  const rows = await query(`SELECT * FROM members WHERE id = ? ${lock ? 'FOR UPDATE' : ''}`, [memberId], conn);
  if (!rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Member not found');
  return rows[0];
}

module.exports = { isStaff, assertMemberAccess, scopeMemberColumn, requireMember };
