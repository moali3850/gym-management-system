class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.isApiError = true;
  }
}
const E = {
  badRequest: (m, d, c = 'BAD_REQUEST') => new ApiError(400, c, m, d),
  unauthorized: (m = 'Authentication required', c = 'UNAUTHENTICATED') => new ApiError(401, c, m),
  forbidden: (m = 'You do not have permission to perform this action', c = 'FORBIDDEN') => new ApiError(403, c, m),
  notFound: (m = 'Resource not found', c = 'NOT_FOUND') => new ApiError(404, c, m),
  conflict: (m, c = 'CONFLICT', d) => new ApiError(409, c, m, d),
};
module.exports = ApiError;
module.exports.E = E;
