const asyncHandler = require("../utils/asyncHandler");
const { searchUsers, getUserStatus } = require("../services/userService");
const { publicUser } = require("../utils/serialize");

const search = asyncHandler(async (req, res) => {
  const users = await searchUsers({
    currentUserId: req.user._id,
    search: req.query.search,
    limit: req.query.limit || 20,
  });
  res.json(users);
});

const status = asyncHandler(async (req, res) => {
  const result = await getUserStatus(req.params.userId);
  res.json(result);
});

const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
});

module.exports = { search, status, getMe };
