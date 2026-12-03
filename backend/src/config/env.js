/**
 * Central environment configuration.
 *
 * Everything the server needs is validated here, once, at boot. If a required
 * value is missing the process fails fast with a readable message instead of
 * crashing later at request time.
 *
 * Note: values are never logged — they may be secrets.
 */
require("dotenv").config();

const { z } = require("zod");

const isTest = process.env.NODE_ENV === "test";
const isProduction = process.env.NODE_ENV === "production";

const csv = (value) =>
  (value || "")
    .split(",")
    .map((item) => item.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const booleanString = (fallback) =>
  z
    .enum(["true", "false"])
    .optional()
    .transform((value) => (value === undefined ? fallback : value === "true"));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGO_URI: z
    .string()
    .min(1)
    .default(
      isTest ? "mongodb://127.0.0.1:27017/inkwell_test" : "mongodb://127.0.0.1:27017/inkwell",
    ),

  // Auth. These are deliberately required in every environment: silently
  // reusing one secret for signing, refresh hashing, and OTP hashing would
  // weaken all three. The test suite sets its own values before importing.
  ACCESS_TOKEN_SECRET: z.string().min(32),
  REFRESH_TOKEN_PEPPER: z.string().min(32),
  OTP_PEPPER: z.string().min(16),
  ACCESS_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().max(120).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().max(365).default(30),
  OTP_TTL_MINUTES: z.coerce.number().int().positive().max(60).default(10),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().max(20).default(5),
  OTP_RESEND_COOLDOWN_SECONDS: z.coerce.number().int().nonnegative().max(3600).default(60),

  // Browser / cookies
  FRONTEND_URLS: z.string().optional(),
  FRONTEND_URL: z.string().optional(),
  COOKIE_DOMAIN: z.string().optional(),
  COOKIE_SAMESITE: z.enum(["none", "lax", "strict"]).optional(),
  COOKIE_SECURE: booleanString(isProduction),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  // Email (Brevo HTTP API)
  BREVO_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().email().optional(),
  EMAIL_FROM_NAME: z.string().default("Inkwell"),

  // Uploads (Cloudinary, signed server-side)
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_FOLDER: z.string().default("inkwell/avatars"),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(10).default(2),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default(isTest ? "silent" : "info"),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Invalid environment configuration:\n${details}`);
}

const raw = parsed.data;

if (
  raw.REFRESH_TOKEN_PEPPER === raw.ACCESS_TOKEN_SECRET ||
  raw.OTP_PEPPER === raw.ACCESS_TOKEN_SECRET ||
  raw.OTP_PEPPER === raw.REFRESH_TOKEN_PEPPER
) {
  throw new Error(
    "ACCESS_TOKEN_SECRET, REFRESH_TOKEN_PEPPER, and OTP_PEPPER must be different values",
  );
}

const frontendUrls = csv(raw.FRONTEND_URLS || raw.FRONTEND_URL || "http://localhost:5173");

if (frontendUrls.length === 0) {
  throw new Error("At least one FRONTEND_URLS origin is required");
}

// A production deploy must never silently fall back to a local database. The
// default exists only so development and tests work without extra setup.
if (isProduction && !process.env.MONGO_URI) {
  throw new Error("MONGO_URI is required in production");
}

const config = {
  env: raw.NODE_ENV,
  isProduction,
  isTest,
  port: raw.PORT,
  mongoUri: raw.MONGO_URI,

  auth: {
    accessSecret: raw.ACCESS_TOKEN_SECRET,
    refreshPepper: raw.REFRESH_TOKEN_PEPPER,
    otpPepper: raw.OTP_PEPPER,
    accessTtlMinutes: raw.ACCESS_TOKEN_TTL_MINUTES,
    refreshTtlDays: raw.REFRESH_TOKEN_TTL_DAYS,
    otpTtlMinutes: raw.OTP_TTL_MINUTES,
    otpMaxAttempts: raw.OTP_MAX_ATTEMPTS,
    otpResendCooldownSeconds: raw.OTP_RESEND_COOLDOWN_SECONDS,
  },

  frontendUrls,
  trustProxy: raw.TRUST_PROXY,

  cookie: {
    name: "inkwell_refresh",
    domain: raw.COOKIE_DOMAIN || undefined,
    sameSite: raw.COOKIE_SAMESITE || (isProduction ? "none" : "lax"),
    secure: raw.COOKIE_SECURE,
    maxAgeMs: raw.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    // Send with all API requests so refresh works across all endpoints.
    path: "/",
  },

  brevo: {
    apiKey: raw.BREVO_API_KEY || "",
    fromEmail: raw.EMAIL_FROM || "",
    fromName: raw.EMAIL_FROM_NAME,
  },

  cloudinary: {
    cloudName: raw.CLOUDINARY_CLOUD_NAME || "",
    apiKey: raw.CLOUDINARY_API_KEY || "",
    apiSecret: raw.CLOUDINARY_API_SECRET || "",
    folder: raw.CLOUDINARY_FOLDER,
  },
  maxUploadBytes: Math.floor(raw.MAX_UPLOAD_MB * 1024 * 1024),

  logLevel: raw.LOG_LEVEL,
};

config.emailEnabled = Boolean(config.brevo.apiKey && config.brevo.fromEmail);
config.uploadEnabled = Boolean(
  config.cloudinary.cloudName && config.cloudinary.apiKey && config.cloudinary.apiSecret,
);

module.exports = { config };
