const mongoose = require("mongoose");
const logger = require("./logger");
const User = require("../models/User");
const Chat = require("../models/Chat");
const Message = require("../models/Message");
const Otp = require("../models/Otp");
const RefreshToken = require("../models/RefreshToken");

const models = [User, Chat, Message, Otp, RefreshToken];

/**
 * Builds the schema indexes. In production, run `npm run migrate` first: the
 * unique direct-chat index cannot be built while duplicate chats exist.
 */
const ensureIndexes = async ({ strict = false } = {}) => {
  for (const model of models) {
    try {
      await model.syncIndexes();
    } catch (error) {
      const message = `Could not sync indexes for ${model.modelName}: ${error.message}`;
      if (strict) throw new Error(message, { cause: error });
      logger.warn(message);
    }
  }
  logger.info("Indexes are up to date");
};

/** Clears presence flags left behind by a previous process. */
const resetPresence = () => User.updateMany({ isOnline: true }, { isOnline: false });

module.exports = { ensureIndexes, resetPresence, models, mongoose };
