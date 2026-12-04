const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { query } = require('../config/db');
const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../config/permissions');

async function authenticate(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new ApiError(401, 'UNAUTHENTICATED', 'Authentication required');
    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    } catch (e) {
      throw new ApiError(401, e.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN', e.name === 'TokenExpiredError' ? 'Your session has expired. Please sign in again.' : 'Invalid authentication token');
    }
    const rows = await query(
      `SELECT u.id, u.email, u.full_name, u.role, u.language, u.is_active, u.token_version,
              m.id AS member_id, t.id AS trainer_id
         FROM users u
         LEFT JOIN members m ON m.user_id = u.id
         LEFT JOIN trainers t ON t.user_id = u.id
        WHERE u.id = ?`,
      [payload.sub],
    );
    const u = rows[0];
    if (!u || !u.is_active || u.token_version !== payload.tv) throw new ApiError(401, 'INVALID_TOKEN', 'Session is no longer valid. Please sign in again.');
    req.user = { id: u.id, email: u.email, fullName: u.full_name, role: u.role, language: u.language, memberId: u.member_id, trainerId: u.trainer_id };
    next();
  } catch (err) { next(err); }
}

/** Allow the request when the user's role holds ANY of the listed permissions. */
const authorize = (...permissions) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'UNAUTHENTICATED', 'Authentication required'));
  if (permissions.some((p) => hasPermission(req.user.role, p))) return next();
  return next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action'));
};

module.exports = { authenticate, authorize };
