const bcrypt = require("bcrypt");
const User = require("../models/User");
const { config } = require("../config/env");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");
const { publicUser } = require("../utils/serialize");
const {
  issueSession,
  rotateSession,
  revokeSession,
  revokeEverything,
  clearRefreshCookie,
} = require("../services/authService");
const {
  requestSignupOtp,
  verifySignupOtp,
  requestResetOtp,
  verifyResetOtp,
  resetPassword,
} = require("../services/otpService");

// A valid-looking hash used to keep failed-login timing roughly constant.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.8d7vGg5oG7p2sJ6r8j1x3o9pZcQ3bWq";

const requestSignup = asyncHandler(async (req, res) => {
  const result = await requestSignupOtp(req.body, req, res);
  res.status(200).json(result);
});

const confirmSignup = asyncHandler(async (req, res) => {
  const session = await verifySignupOtp(req.body, req, res);
  res.status(201).json({ success: true, ...session });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

  // Compare against a dummy hash when the account does not exist so response
  // time does not reveal which emails are registered.
  const matches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH).catch(() => false);

  if (!user || !matches) {
    throw new AppError(401, "Invalid email or password", "INVALID_CREDENTIALS");
  }

  const session = await issueSession(user, req, res);
  res.json({ success: true, ...session });
});

const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.[config.cookie.name];
  try {
    const session = await rotateSession(token, req, res);
    res.json({ success: true, ...session });
  } catch (error) {
    clearRefreshCookie(res);
    throw error;
  }
});

const logout = asyncHandler(async (req, res) => {
  await revokeSession(req.cookies?.[config.cookie.name]);
  clearRefreshCookie(res);
  res.json({ success: true, message: "Signed out" });
});

const logoutAll = asyncHandler(async (req, res) => {
  await revokeEverything(req.user);
  clearRefreshCookie(res);
  res.json({ success: true, message: "Signed out of all devices" });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await requestResetOtp(req.body);
  res.json(result);
});

const confirmResetOtp = asyncHandler(async (req, res) => {
  const result = await verifyResetOtp(req.body);
  res.json(result);
});

const performReset = asyncHandler(async (req, res) => {
  const result = await resetPassword(req.body);
  clearRefreshCookie(res);
  res.json(result);
});

module.exports = {
  requestSignup,
  confirmSignup,
  login,
  refresh,
  logout,
  logoutAll,
  me,
  forgotPassword,
  confirmResetOtp,
  performReset,
};
