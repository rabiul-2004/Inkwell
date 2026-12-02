const User = require("../models/User");
const AppError = require("../utils/AppError");
const { verifyAccessToken } = require("../utils/tokens");
const asyncHandler = require("../utils/asyncHandler");

const extractBearer = (header) => {
  if (!header || !header.startsWith("Bearer ")) return null;
  return header.slice(7).trim();
};

/**
 * Authenticates a request using the short-lived access token.
 *
 * The token carries a `ver` claim that must match the user's current
 * `tokenVersion`; incrementing that version revokes every access token.
 */
const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearer(req.headers.authorization);
  if (!token) {
    throw new AppError(401, "Authentication required", "AUTH_REQUIRED");
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError(401, "Session expired or invalid", "INVALID_TOKEN");
  }

  if (payload.type !== "access" || !payload.sub) {
    throw new AppError(401, "Session expired or invalid", "INVALID_TOKEN");
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError(401, "Session expired or invalid", "INVALID_TOKEN");
  }
  if ((user.tokenVersion || 0) !== Number(payload.ver || 0)) {
    throw new AppError(401, "Session has been revoked", "SESSION_REVOKED");
  }

  req.user = user;
  return next();
});

module.exports = { requireAuth, extractBearer };
