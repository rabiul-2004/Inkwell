const User = require("../models/User");
const AppError = require("../utils/AppError");
const { escapeRegex } = require("../utils/escapeRegex");

/**
 * Searches users by name or email. The query is escaped, length-limited, and
 * projected so password hashes never leave the database.
 */
const searchUsers = async ({ currentUserId, search, limit }) => {
  const term = (search || "").trim().slice(0, 80);
  if (!term) return [];

  const pattern = new RegExp(escapeRegex(term), "i");
  const users = await User.find({
    _id: { $ne: currentUserId },
    $or: [{ name: pattern }, { email: pattern }],
  })
    // Email is used for matching but never returned: search results must not
    // expose addresses of people the caller has not spoken to.
    .select("name pic isOnline lastSeen")
    .sort({ name: 1 })
    .limit(limit)
    .lean();

  return users.map((user) => ({
    _id: user._id,
    name: user.name,
    pic: user.pic,
    isOnline: Boolean(user.isOnline),
    lastSeen: user.lastSeen || null,
  }));
};

const getUserStatus = async (userId) => {
  const user = await User.findById(userId).select("isOnline lastSeen");
  if (!user) throw new AppError(404, "User not found", "USER_NOT_FOUND");
  return { isOnline: Boolean(user.isOnline), lastSeen: user.lastSeen || null };
};

module.exports = { searchUsers, getUserStatus };
