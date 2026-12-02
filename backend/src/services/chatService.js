const Chat = require("../models/Chat");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { serializeChat } = require("../utils/serialize");

const USER_FIELDS = "name email pic isOnline lastSeen";

const directKeyFor = (a, b) => [a.toString(), b.toString()].sort().join("_");

const populateChat = (query) =>
  query
    .populate("users", USER_FIELDS)
    .populate("groupAdmin", USER_FIELDS)
    .populate({
      path: "latestMessage",
      populate: { path: "sender", select: "name pic" },
    });

const findById = (chatId) => populateChat(Chat.findById(chatId));

const assertMember = async (chatId, userId) => {
  const chat = await Chat.findById(chatId);
  if (!chat) throw new AppError(404, "Chat not found", "CHAT_NOT_FOUND");
  const isMember = chat.users.some((id) => id.toString() === userId.toString());
  if (!isMember) throw new AppError(404, "Chat not found", "CHAT_NOT_FOUND");
  return chat;
};

const accessDirectChat = async (currentUser, otherUserId) => {
  if (currentUser._id.toString() === otherUserId.toString()) {
    throw new AppError(400, "You cannot start a chat with yourself", "SELF_CHAT");
  }

  const other = await User.findById(otherUserId).select(USER_FIELDS);
  if (!other) throw new AppError(404, "User not found", "USER_NOT_FOUND");

  const directKey = directKeyFor(currentUser._id, otherUserId);
  const existing = await populateChat(Chat.findOne({ directKey }));
  if (existing) return serializeChat(existing);

  try {
    const created = await Chat.create({
      chatName: "Direct chat",
      isGroupChat: false,
      users: [currentUser._id, otherUserId],
      directKey,
    });
    return serializeChat(await findById(created._id));
  } catch (error) {
    // Unique directKey means a concurrent request won the race; reuse it.
    if (error?.code === 11000) {
      const raced = await populateChat(Chat.findOne({ directKey }));
      if (raced) return serializeChat(raced);
    }
    throw error;
  }
};

const listChats = async (userId, limit = 100) => {
  const chats = await populateChat(
    Chat.find({ users: userId }).sort({ updatedAt: -1 }).limit(limit),
  ).lean();

  // With `.lean()` the Map becomes a plain object already, but normalise
  // defensively so the response shape never depends on Mongoose internals.
  return chats.map((chat) => serializeChat(chat));
};

const createGroupChat = async (creator, { chatName, groupMembers }) => {
  const memberIds = [...new Set(groupMembers.map((id) => id.toString()))].filter(
    (id) => id !== creator._id.toString(),
  );

  if (memberIds.length < 2) {
    throw new AppError(400, "A group needs at least two other members", "GROUP_TOO_SMALL");
  }
  if (memberIds.length > 49) {
    throw new AppError(400, "A group can have at most 50 members", "GROUP_TOO_LARGE");
  }

  const existingCount = await User.countDocuments({ _id: { $in: memberIds } });
  if (existingCount !== memberIds.length) {
    throw new AppError(400, "One or more selected users do not exist", "INVALID_MEMBER");
  }

  const chat = await Chat.create({
    chatName: chatName.trim(),
    isGroupChat: true,
    users: [creator._id, ...memberIds],
    groupAdmin: creator._id,
    unreadCount: Object.fromEntries(
      memberIds.map((id) => [id, 0]).concat([[creator._id.toString(), 0]]),
    ),
  });

  return serializeChat(await findById(chat._id));
};

const requireGroupAdmin = (chat, userId) => {
  if (!chat.isGroupChat) {
    throw new AppError(400, "This operation only applies to group chats", "NOT_A_GROUP");
  }
  if (!chat.groupAdmin || chat.groupAdmin.toString() !== userId.toString()) {
    throw new AppError(403, "Only the group admin can do that", "NOT_GROUP_ADMIN");
  }
};

const renameGroup = async (userId, { chatId, chatName }) => {
  const chat = await assertMember(chatId, userId);
  requireGroupAdmin(chat, userId);
  chat.chatName = chatName.trim();
  await chat.save();
  return serializeChat(await findById(chat._id));
};

const addToGroup = async (userId, { chatId, memberId }) => {
  const chat = await assertMember(chatId, userId);
  requireGroupAdmin(chat, userId);

  if (chat.users.length >= 50) {
    throw new AppError(400, "A group can have at most 50 members", "GROUP_TOO_LARGE");
  }
  if (chat.users.some((id) => id.toString() === memberId)) {
    throw new AppError(409, "That user is already in the group", "ALREADY_MEMBER");
  }

  const member = await User.findById(memberId).select("_id");
  if (!member) throw new AppError(404, "User not found", "USER_NOT_FOUND");

  await Chat.updateOne(
    { _id: chat._id },
    {
      $addToSet: { users: memberId },
      $set: { [`unreadCount.${memberId}`]: 0 },
    },
  );

  return serializeChat(await findById(chat._id));
};

const removeFromGroup = async (userId, { chatId, memberId }) => {
  const chat = await assertMember(chatId, userId);
  if (!chat.isGroupChat) {
    throw new AppError(400, "This operation only applies to group chats", "NOT_A_GROUP");
  }

  const isAdmin = chat.groupAdmin?.toString() === userId.toString();
  const isSelf = userId.toString() === memberId;

  if (!isAdmin && !isSelf) {
    throw new AppError(403, "You can only leave a group yourself", "NOT_GROUP_ADMIN");
  }
  if (chat.groupAdmin?.toString() === memberId) {
    // Locked decision: the admin cannot leave or be removed until ownership is
    // transferred, so a group can never be left without an admin.
    throw new AppError(
      400,
      "Transfer group ownership before the admin leaves the group",
      "ADMIN_CANNOT_LEAVE",
    );
  }
  if (!chat.users.some((id) => id.toString() === memberId)) {
    throw new AppError(404, "That user is not in the group", "NOT_A_MEMBER");
  }

  await Chat.updateOne(
    { _id: chat._id },
    { $pull: { users: memberId }, $unset: { [`unreadCount.${memberId}`]: "" } },
  );

  return serializeChat(await findById(chat._id));
};

const transferAdmin = async (userId, { chatId, memberId }) => {
  const chat = await assertMember(chatId, userId);
  requireGroupAdmin(chat, userId);

  if (!chat.users.some((id) => id.toString() === memberId)) {
    throw new AppError(404, "That user is not in the group", "NOT_A_MEMBER");
  }

  chat.groupAdmin = memberId;
  await chat.save();
  return serializeChat(await findById(chat._id));
};

const markAsRead = async (userId, chatId) => {
  await assertMember(chatId, userId);
  await Chat.updateOne({ _id: chatId, users: userId }, { $set: { [`unreadCount.${userId}`]: 0 } });
  return { success: true };
};

module.exports = {
  directKeyFor,
  accessDirectChat,
  listChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  transferAdmin,
  markAsRead,
  assertMember,
  findById,
};
