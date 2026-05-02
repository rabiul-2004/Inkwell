/**
 * Converts Mongoose Map to plain object for proper JSON serialization
 * @param {Map|Object} map - The Map or object to convert
 * @returns {Object} Plain object representation
 */
const convertMapToObject = (map) => {
  if (!map) return {};

  const result = {};

  if (typeof map.forEach === "function") {
    // It's a Map
    map.forEach((value, key) => {
      result[key] = value;
    });
  } else if (typeof map === "object") {
    // It's already an object
    Object.assign(result, map);
  }

  return result;
};

/**
 * Serializes a chat object for API response
 * Converts Map fields to plain objects
 * @param {Object} chat - Mongoose chat document
 * @returns {Object} Serialized chat object
 */
const serializeChat = (chat) => {
  if (!chat) return null;

  const chatObj = chat.toObject();
  chatObj.unreadCount = convertMapToObject(chatObj.unreadCount);

  return chatObj;
};

/**
 * Serializes an array of chat objects
 * @param {Array} chats - Array of Mongoose chat documents
 * @returns {Array} Array of serialized chat objects
 */
const serializeChats = (chats) => {
  if (!Array.isArray(chats)) return [];

  return chats.map(serializeChat);
};

module.exports = {
  convertMapToObject,
  serializeChat,
  serializeChats,
};
