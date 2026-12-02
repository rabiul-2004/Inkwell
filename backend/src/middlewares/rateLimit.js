const rateLimit = require("express-rate-limit");
const { config } = require("../config/env");

const disabled = () => config.isTest;

const base = {
  standardHeaders: true,
  legacyHeaders: false,
  skip: disabled,
  message: {
    success: false,
    message: "Too many requests. Please slow down and try again later.",
    error: { code: "RATE_LIMITED", message: "Too many requests" },
  },
};

const generalLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 600,
});

const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 30,
});

const otpLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 10,
});

const searchLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 60,
});

const uploadLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 20,
});

module.exports = { generalLimiter, authLimiter, otpLimiter, searchLimiter, uploadLimiter };
