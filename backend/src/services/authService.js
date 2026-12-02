const RefreshToken = require("../models/RefreshToken");
const User = require("../models/User");
const { config } = require("../config/env");
const AppError = require("../utils/AppError");
const { publicUser } = require("../utils/serialize");
const { signAccessToken, generateRefreshToken, hashRefreshToken } = require("../utils/tokens");

const cookieOptions = () => ({
  httpOnly: true,
  secure: config.cookie.secure,
  sameSite: config.cookie.sameSite,
  domain: config.cookie.domain,
  path: config.cookie.path,
  maxAge: config.cookie.maxAgeMs,
});

const setRefreshCookie = (res, token) => {
  res.cookie(config.cookie.name, token, cookieOptions());
};

const clearRefreshCookie = (res) => {
  const { maxAge: _maxAge, ...options } = cookieOptions();
  res.clearCookie(config.cookie.name, options);
};

const newExpiry = () => new Date(Date.now() + config.cookie.maxAgeMs);

const createRefreshRecord = (userId, token, req) =>
  RefreshToken.create({
    user: userId,
    tokenHash: hashRefreshToken(token),
    expiresAt: newExpiry(),
    createdByIp: req.ip,
    userAgent: (req.get("user-agent") || "").slice(0, 512),
  });

const issueSession = async (user, req, res) => {
  const refreshToken = generateRefreshToken();
  await createRefreshRecord(user._id, refreshToken, req);
  setRefreshCookie(res, refreshToken);
  return { user: publicUser(user), accessToken: signAccessToken(user) };
};

const rotateSession = async (rawToken, req, res) => {
  if (!rawToken) throw new AppError(401, "Session expired", "NO_REFRESH_TOKEN");

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing) throw new AppError(401, "Session expired", "INVALID_REFRESH_TOKEN");

  if (existing.revokedAt) {
    // A revoked token being reused usually means it was stolen. Kill the whole
    // family so both the attacker and the victim have to sign in again.
    await RefreshToken.updateMany(
      { user: existing.user, revokedAt: null },
      { revokedAt: new Date() },
    );
    throw new AppError(401, "Session expired", "REFRESH_TOKEN_REUSED");
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    await RefreshToken.deleteOne({ _id: existing._id });
    throw new AppError(401, "Session expired", "REFRESH_TOKEN_EXPIRED");
  }

  // Claim the token atomically so two parallel refreshes cannot both succeed.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: existing._id, revokedAt: null },
    { revokedAt: new Date() },
    { new: true },
  );
  if (!claimed) {
    await RefreshToken.updateMany(
      { user: existing.user, revokedAt: null },
      { revokedAt: new Date() },
    );
    throw new AppError(401, "Session expired", "REFRESH_TOKEN_REUSED");
  }

  const user = await User.findById(existing.user);
  if (!user) throw new AppError(401, "Session expired", "INVALID_REFRESH_TOKEN");

  const nextToken = generateRefreshToken();
  const nextHash = hashRefreshToken(nextToken);
  await createRefreshRecord(user._id, nextToken, req);
  claimed.replacedByHash = nextHash;
  await claimed.save();

  setRefreshCookie(res, nextToken);
  return { user: publicUser(user), accessToken: signAccessToken(user) };
};

const revokeSession = async (rawToken) => {
  if (!rawToken) return;
  await RefreshToken.updateOne(
    { tokenHash: hashRefreshToken(rawToken), revokedAt: null },
    { revokedAt: new Date() },
  );
};

const revokeAllSessions = (userId) =>
  RefreshToken.updateMany({ user: userId, revokedAt: null }, { revokedAt: new Date() });

/** Invalidates access tokens as well as refresh tokens. */
const revokeEverything = async (user) => {
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();
  await revokeAllSessions(user._id);
};

module.exports = {
  issueSession,
  rotateSession,
  revokeSession,
  revokeAllSessions,
  revokeEverything,
  setRefreshCookie,
  clearRefreshCookie,
  cookieOptions,
};
