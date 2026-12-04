
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const make = (windowMs, max, message) => rateLimit({
  windowMs,
  max,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => env.rateLimitDisabled,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message,
    },
  },
});

module.exports = {
  apiLimiter: make(15 * 60 * 1000, 600, 'Too many requests, please slow down.'),

  authLimiter: make(15 * 60 * 1000, 10, 'Too many attempts. Please try again in 15 minutes.'),

  chatLimiter: make(60 * 1000, 20, 'Too many chat requests. Please try again later.'),
};

