const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

// Extension comes from the validated MIME type, never from the client-supplied filename.
const MIME_EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

function sniff(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

/** Resolve a stored relative path inside the uploads dir; returns null if it escapes it. */
function safeUploadPath(relPath) {
  if (!relPath) return null;
  const abs = path.resolve(env.uploadsDir, relPath.replace(/^\/?uploads\//, ''));
  return abs.startsWith(path.resolve(env.uploadsDir) + path.sep) ? abs : null;
}
function removeUpload(relPath) {
  const abs = safeUploadPath(relPath);
  if (abs) fs.unlink(abs, () => {});
}

function imageUpload(folder, field = 'photo') {
  const dest = path.join(env.uploadsDir, folder);
  fs.mkdirSync(dest, { recursive: true });
  const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, dest),
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${MIME_EXT[file.mimetype] || '.bin'}`),
  });
  const upload = multer({
    storage,
    limits: { fileSize: env.maxUploadBytes, files: 1 },
    fileFilter: (req, file, cb) => (MIME_EXT[file.mimetype] ? cb(null, true) : cb(new ApiError(400, 'INVALID_FILE_TYPE', 'Only JPEG, PNG or WebP images are allowed'))),
  }).single(field);

  return (req, res, next) => upload(req, res, (err) => {
    if (err) return next(err);
    if (!req.file) return next();
    // Verify real content (magic bytes), not just the declared MIME type.
    try {
      const fd = fs.openSync(req.file.path, 'r');
      const buf = Buffer.alloc(12);
      fs.readSync(fd, buf, 0, 12, 0);
      fs.closeSync(fd);
      if (sniff(buf) !== req.file.mimetype) {
        fs.unlinkSync(req.file.path);
        return next(new ApiError(400, 'INVALID_FILE_CONTENT', 'The uploaded file is not a valid image'));
      }
    } catch (e) { return next(e); }
    req.file.publicPath = `/uploads/${folder}/${req.file.filename}`;
    return next();
  });
}

module.exports = { imageUpload, removeUpload, safeUploadPath, sniff };
