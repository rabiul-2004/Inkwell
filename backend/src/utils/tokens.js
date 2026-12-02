const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { config } = require("../config/env");

const ACCESS_TYPE = "access";
const REFRESH_BYTES = 48;

const signAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      ver: user.tokenVersion || 0,
      type: ACCESS_TYPE,
    },
    config.auth.accessSecret,
    {
      expiresIn: `${config.auth.accessTtlMinutes}m`,
      issuer: "inkwell-api",
      audience: "inkwell-client",
    },
  );

const verifyAccessToken = (token) =>
  jwt.verify(token, config.auth.accessSecret, {
    issuer: "inkwell-api",
    audience: "inkwell-client",
  });

/** Raw refresh token. Only its hash is ever stored. */
const generateRefreshToken = () => crypto.randomBytes(REFRESH_BYTES).toString("hex");

/**
 * Refresh tokens are hashed with a server-side pepper. A leaked database alone
 * is not enough to use the tokens.
 */
const hashRefreshToken = (token) =>
  crypto.createHmac("sha256", config.auth.refreshPepper).update(token).digest("hex");

const generateOtp = () => crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");

const hashOtp = (email, otp) =>
  crypto
    .createHmac("sha256", config.auth.otpPepper)
    .update(`${email.toLowerCase()}:${otp}`)
    .digest("hex");

/** Constant-time comparison of two hex strings. */
const safeEqual = (a, b) => {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
};

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  generateOtp,
  hashOtp,
  safeEqual,
};
