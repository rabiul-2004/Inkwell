const Message = require("../models/Message");
const Chat = require("../models/Chat");
const AppError = require("../utils/AppError");
const { serializeMessage } = require("../utils/serialize");
const { assertMember } = require("./chatService");

const MAX_CONTENT = 2000;

const broadcastMessage = (io, message) => {
  if (!io || !message) return;
  const chat = message.chat;
  const userIds = Array.isArray(chat?.users) ? chat.users : [];
  const seen = new Set();

  for (const user of userIds) {
    const id = (user._id || user).toString();
    if (seen.has(id)) continue;
    seen.add(id);
    io.to(`user:${id}`).emit("message:new", message);
  }
};

const createMessage = async ({ chatId, senderId, content, clientId }, io) => {
  const trimmed = String(content || "").trim();
  if (!trimmed) {
    throw new AppError(422, "Message cannot be empty", "EMPTY_MESSAGE");
  }
  if (trimmed.length > MAX_CONTENT) {
    throw new AppError(422, "Message is too long", "MESSAGE_TOO_LONG", {
      maxLength: MAX_CONTENT,
    });
  }

  const chat = await assertMember(chatId, senderId);

  const message = await Message.create({
    sender: senderId,
    chat: chat._id,
    content: trimmed,
    clientId: clientId || undefined,
  });

  const increments = {};
  const sets = { latestMessage: message._id, [`unreadCount.${senderId}`]: 0 };
  for (const memberId of chat.users) {
    const id = memberId.toString();
    if (id !== senderId.toString()) increments[`unreadCount.${id}`] = 1;
  }

  await Chat.updateOne(
    { _id: chat._id },
    {
      $set: sets,
      ...(Object.keys(increments).length ? { $inc: increments } : {}),
    },
  );

  const populated = await Message.findById(message._id)
    .populate("sender", "name pic")
    .populate("chat", "chatName isGroupChat users");

  const payload = serializeMessage(populated);
  broadcastMessage(io, payload);
  return payload;
};

const toDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(422, "Invalid pagination cursor", "INVALID_CURSOR");
  }
  return date;
};

const listMessages = async ({ chatId, userId, before, limit = 30 }) => {
  await assertMember(chatId, userId);

  const query = { chat: chatId, deletedAt: null };
  const cursor = toDate(before);
  if (cursor) query.createdAt = { $lt: cursor };

  const rows = await Message.find(query)
    .populate("sender", "name pic")
    .sort({ createdAt: -1 })
    .limit(limit + 1)
    .lean();

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const ascending = page.reverse();
  const oldest = ascending[0];

  return {
    messages: ascending,
    nextCursor: hasMore && oldest ? new Date(oldest.createdAt).toISOString() : null,
  };
};

module.exports = { createMessage, listMessages, broadcastMessage, MAX_CONTENT };
