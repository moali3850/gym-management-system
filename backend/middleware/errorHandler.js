const multer = require('multer');

function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: `Route ${req.method} ${req.originalUrl.split('?')[0]} not found` } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500; let code = 'INTERNAL_ERROR'; let message = 'Something went wrong on the server'; let details;

  if (err.isApiError) ({ status, code, message, details } = err);
  else if (err instanceof multer.MulterError) {
    status = 400; code = 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : 'Invalid file upload';
  } else if (err.type === 'entity.parse.failed') { status = 400; code = 'INVALID_JSON'; message = 'Malformed JSON body'; }
  else if (err.type === 'entity.too.large') { status = 413; code = 'PAYLOAD_TOO_LARGE'; message = 'Request body is too large'; }
  else if (err.code === 'ER_DUP_ENTRY') { status = 409; code = 'DUPLICATE'; message = 'A record with these details already exists'; }
  else if (err.code === 'ER_ROW_IS_REFERENCED_2') { status = 409; code = 'IN_USE'; message = 'This record is referenced by other data and cannot be deleted. Deactivate it instead.'; }
  else if (err.code === 'ER_NO_REFERENCED_ROW_2') { status = 400; code = 'INVALID_REFERENCE'; message = 'A referenced record does not exist'; }

  if (status >= 500) {
    // Log method, path and error only. Never log request bodies, headers or tokens.
    console.error(`[error] ${req.method} ${req.originalUrl.split('?')[0]} -> ${err.code || ''} ${err.message}`);
    if (process.env.NODE_ENV !== 'production') console.error(err.stack);
  }
  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  res.status(status).json(body);
}

module.exports = { notFound, errorHandler };
