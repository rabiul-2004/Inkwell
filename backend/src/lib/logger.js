const pino = require("pino");
const { config } = require("../config/env");

const logger = pino({
  level: config.logLevel,
  base: undefined,
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "*.password",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "*.otp",
    ],
    censor: "[redacted]",
  },
});

module.exports = logger;
