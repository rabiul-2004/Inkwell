const bcrypt = require("bcrypt");
const Otp = require("../models/Otp");
const User = require("../models/User");
const { config } = require("../config/env");
const logger = require("../lib/logger");
const AppError = require("../utils/AppError");
const { generateOtp, hashOtp, safeEqual } = require("../utils/tokens");
const { sendSignupOtpEmail, sendResetOtpEmail } = require("../lib/email");
const { issueSession } = require("./authService");
const { publicUser } = require("../utils/serialize");

const OTP_TTL_MS = config.auth.otpTtlMinutes * 60 * 1000;
const COOLDOWN_MS = config.auth.otpResendCooldownSeconds * 1000;

const invalidCode = () => new AppError(400, "Invalid or expired verification code", "INVALID_OTP");

const ensureResendAllowed = (existing, resend) => {
  const now = Date.now();
  if (existing && existing.expiresAt.getTime() <= now) {
    return false;
  }
  if (existing && !resend) {
    throw new AppError(
      429,
      "A verification code was already sent. Check your email or request a new one.",
      "OTP_ALREADY_SENT",
      { retryAfterSeconds: Math.ceil((existing.lastSentAt.getTime() + COOLDOWN_MS - now) / 1000) },
    );
  }
  if (existing && resend && existing.lastSentAt.getTime() + COOLDOWN_MS > now) {
    throw new AppError(429, "Please wait before requesting another code", "OTP_COOLDOWN", {
      retryAfterSeconds: Math.ceil((existing.lastSentAt.getTime() + COOLDOWN_MS - now) / 1000),
    });
  }
  return true;
};

const deliverOtp = async ({ email, purpose, pendingUser }) => {
  const otp = generateOtp();
  const codeHash = hashOtp(email, otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await Otp.deleteMany({ email, purpose });
  await Otp.create({
    email,
    purpose,
    codeHash,
    pendingUser,
    expiresAt,
    lastSentAt: new Date(),
    attempts: 0,
  });

  // Local development convenience: with no Brevo key configured, keep the OTP
  // record and surface the code in the server log instead of locking you out.
  if (!config.emailEnabled) {
    if (config.isProduction) {
      await Otp.deleteMany({ email, purpose });
      throw new AppError(
        503,
        "Email delivery is not configured on this server",
        "EMAIL_UNAVAILABLE",
      );
    }
    logger.warn({ email, purpose, otp }, "Email disabled: use this OTP locally");
    return { devOtp: otp };
  }

  const result =
    purpose === "signup"
      ? await sendSignupOtpEmail(email, otp)
      : await sendResetOtpEmail(email, otp);

  if (!result.success) {
    // Do not leave an unusable code behind.
    await Otp.deleteMany({ email, purpose });
    throw new AppError(502, "Could not send verification email", "EMAIL_FAILED");
  }

  return {};
};

const requestSignupOtp = async ({ name, email, password, pic, resend }, _req, _res) => {
  const normalizedEmail = email.toLowerCase();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError(409, "An account with that email already exists", "EMAIL_IN_USE");
  }

  const existing = await Otp.findOne({ email: normalizedEmail, purpose: "signup" });
  ensureResendAllowed(existing, resend);

  const passwordHash = await bcrypt.hash(password, 12);
  const delivered = await deliverOtp({
    email: normalizedEmail,
    purpose: "signup",
    pendingUser: {
      name: name.trim(),
      email: normalizedEmail,
      pic: pic || "",
      passwordHash,
    },
  });

  return {
    success: true,
    message: "Verification code sent to your email",
    email: normalizedEmail,
    ...(delivered.devOtp ? { devOtp: delivered.devOtp } : {}),
  };
};

const verifySignupOtp = async ({ email, otp }, req, res) => {
  const normalizedEmail = email.toLowerCase();
  const record = await Otp.findOne({ email: normalizedEmail, purpose: "signup" });
  if (!record) throw invalidCode();

  if (record.expiresAt.getTime() <= Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw invalidCode();
  }
  if (record.attempts >= config.auth.otpMaxAttempts) {
    await Otp.deleteOne({ _id: record._id });
    throw new AppError(429, "Too many attempts. Request a new code.", "OTP_LOCKED");
  }
  if (!safeEqual(hashOtp(normalizedEmail, otp), record.codeHash)) {
    record.attempts += 1;
    if (record.attempts >= config.auth.otpMaxAttempts) {
      await Otp.deleteOne({ _id: record._id });
    } else {
      await record.save();
    }
    throw invalidCode();
  }

  if (await User.exists({ email: normalizedEmail })) {
    await Otp.deleteOne({ _id: record._id });
    throw new AppError(409, "An account with that email already exists", "EMAIL_IN_USE");
  }

  const user = await User.create({
    name: record.pendingUser.name,
    email: normalizedEmail,
    password: record.pendingUser.passwordHash,
    pic: record.pendingUser.pic || "",
  });

  await Otp.deleteOne({ _id: record._id });
  return issueSession(user, req, res);
};

const requestResetOtp = async ({ email, resend }) => {
  const normalizedEmail = email.toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });

  // Do not reveal whether an account exists. Always return the same message.
  const generic = {
    success: true,
    message: "If an account with that email exists, a reset code has been sent.",
  };
  if (!user) return generic;

  const existing = await Otp.findOne({ email: normalizedEmail, purpose: "reset-password" });
  try {
    ensureResendAllowed(existing, resend);
  } catch (error) {
    // Cooldown and "already sent" errors would prove the account exists. Return
    // the same generic response an unknown address receives.
    if (error?.code === "OTP_ALREADY_SENT" || error?.code === "OTP_COOLDOWN") {
      return generic;
    }
    throw error;
  }

  let delivered;
  try {
    delivered = await deliverOtp({
      email: normalizedEmail,
      purpose: "reset-password",
      pendingUser: {},
    });
  } catch (error) {
    // Keep the response identical for existing and non-existing accounts.
    if (error?.code === "EMAIL_FAILED" || error?.code === "EMAIL_UNAVAILABLE") {
      logger.error({ err: error }, "Reset email could not be delivered");
      return generic;
    }
    throw error;
  }

  return { ...generic, ...(delivered.devOtp ? { devOtp: delivered.devOtp } : {}) };
};

const loadResetRecord = async (email, otp) => {
  const normalizedEmail = email.toLowerCase();
  const record = await Otp.findOne({ email: normalizedEmail, purpose: "reset-password" });
  if (!record) throw invalidCode();
  if (record.expiresAt.getTime() <= Date.now()) {
    await Otp.deleteOne({ _id: record._id });
    throw invalidCode();
  }
  if (record.attempts >= config.auth.otpMaxAttempts) {
    await Otp.deleteOne({ _id: record._id });
    throw new AppError(429, "Too many attempts. Request a new code.", "OTP_LOCKED");
  }
  if (!safeEqual(hashOtp(normalizedEmail, otp), record.codeHash)) {
    record.attempts += 1;
    if (record.attempts >= config.auth.otpMaxAttempts) {
      await Otp.deleteOne({ _id: record._id });
    } else {
      await record.save();
    }
    throw invalidCode();
  }
  return { record, normalizedEmail };
};

const verifyResetOtp = async ({ email, otp }) => {
  const { record } = await loadResetRecord(email, otp);
  record.verifiedAt = new Date();
  await record.save();
  return { success: true, message: "Code verified. Choose a new password." };
};

const resetPassword = async ({ email, otp, newPassword }) => {
  const { record, normalizedEmail } = await loadResetRecord(email, otp);
  if (!record.verifiedAt) {
    throw new AppError(400, "Verify the code before resetting your password", "OTP_NOT_VERIFIED");
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) throw invalidCode();

  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  // Every refresh token for this user is now useless.
  const RefreshToken = require("../models/RefreshToken");
  await RefreshToken.updateMany({ user: user._id, revokedAt: null }, { revokedAt: new Date() });
  await Otp.deleteOne({ _id: record._id });

  return { success: true, message: "Password reset successfully", user: publicUser(user) };
};

module.exports = {
  requestSignupOtp,
  verifySignupOtp,
  requestResetOtp,
  verifyResetOtp,
  resetPassword,
};
