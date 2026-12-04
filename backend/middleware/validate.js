const ApiError = require('../utils/ApiError');
const { removeUpload } = require('./upload');

/** validate({ body, query, params }) - replaces req parts with the sanitised values (unknown keys are dropped). */
module.exports = (schemas) => (req, res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const { value, error } = schemas[part].validate(req[part] || {}, { abortEarly: false, stripUnknown: true, convert: true });
    if (error) {
      if (req.file && req.file.publicPath) removeUpload(req.file.publicPath); // don't leave orphaned uploads behind
      return next(new ApiError(400, 'VALIDATION_ERROR', 'Validation failed', error.details.map((d) => ({ field: d.path.join('.'), message: d.message.replace(/"/g, '') }))));
    }
    if (part === 'query') Object.defineProperty(req, 'query', { value, writable: true, configurable: true });
    else req[part] = value;
  }
  return next();
};
