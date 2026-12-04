const path = require("path");
// Tests load .env.test (a separate, disposable database); everything else loads .env
require("dotenv").config({
  path: path.join(
    __dirname,
    "..",
    process.env.NODE_ENV === "test" ? ".env.test" : ".env",
  ),
});

function required(name) {
  const v = process.env[name];
  if (!v || !v.trim())
    throw new Error(`Missing required environment variable: ${name}`);
  return v.trim();
}
const bool = (v, d = false) =>
  v === undefined || v === ""
    ? d
    : ["1", "true", "yes"].includes(String(v).toLowerCase());
const int = (v, d) =>
  v === undefined || v === "" || Number.isNaN(Number(v)) ? d : parseInt(v, 10);

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = required("JWT_SECRET");
if (jwtSecret.length < 32)
  throw new Error("JWT_SECRET must be at least 32 characters long");

const env = {
  nodeEnv,
  isProd: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port: int(process.env.PORT, 5000),
  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  trustProxy: int(process.env.TRUST_PROXY, 0),
  frontendUrl: (process.env.FRONTEND_URL || "http://localhost:5173").replace(
    /\/$/,
    "",
  ),
  timezone: process.env.APP_TIMEZONE || "Africa/Cairo",
  db: {
    host: required("DB_HOST"),
    port: int(process.env.DB_PORT, 4000),
    user: required("DB_USER"),
    password: required("DB_PASSWORD"),
    database: required("DB_NAME"),
    ssl: bool(process.env.DB_SSL, true),
    sslCa: process.env.DB_SSL_CA || "",
    poolSize: int(process.env.DB_POOL_SIZE, 10),
  },
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "2h",
  bcryptRounds: Math.min(Math.max(int(process.env.BCRYPT_ROUNDS, 12), 10), 15),
  allowPublicRegistration: bool(process.env.ALLOW_PUBLIC_REGISTRATION, false),
  maxFreezeDays: int(process.env.MAX_FREEZE_DAYS, 30),
  expiryNoticeDays: int(process.env.EXPIRY_NOTICE_DAYS, 7),
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 2) * 1024 * 1024,
  uploadsDir: path.join(__dirname, "..", "uploads"),
  rateLimitDisabled:
    nodeEnv === "test" && bool(process.env.RATE_LIMIT_DISABLED, true),
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: int(process.env.SMTP_PORT, 587),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.MAIL_FROM || "Gym Management <no-reply@localhost>",
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || "",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  },
};

module.exports = env;
