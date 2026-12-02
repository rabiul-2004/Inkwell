/** Converts a Mongoose Map (or plain object) into a plain object. */
const convertMapToObject = (map) => {
  if (!map) return {};
  const result = {};
  if (typeof map.forEach === "function") {
    map.forEach((value, key) => {
      result[key] = value;
    });
  } else if (typeof map === "object") {
    Object.assign(result, map);
  }
  return result;
};

const publicUser = (user) => {
  if (!user) return null;
  const raw = typeof user.toObject === "function" ? user.toObject() : user;
  return {
    _id: raw._id,
    name: raw.name,
    email: raw.email,
    pic: raw.pic,
    isOnline: Boolean(raw.isOnline),
    lastSeen: raw.lastSeen || null,
  };
};

const serializeMessage = (message) => {
  if (!message) return null;
  const raw = typeof message.toObject === "function" ? message.toObject() : message;
  return {
    _id: raw._id,
    content: raw.content,
    sender: raw.sender,
    chat: raw.chat,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
};

const serializeChat = (chat) => {
  if (!chat) return null;
  const raw = typeof chat.toObject === "function" ? chat.toObject() : chat;
  return {
    ...raw,
    unreadCount: convertMapToObject(raw.unreadCount),
  };
};

module.exports = { convertMapToObject, publicUser, serializeMessage, serializeChat };
