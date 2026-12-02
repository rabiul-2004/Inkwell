const mongoose = require("mongoose");
const { config } = require("../config/env");
const logger = require("./logger");

/**
 * Connects to MongoDB and fails fast. The server does not start accepting
 * traffic until the database is reachable.
 */
const connectDb = async () => {
  mongoose.set("strictQuery", true);
  await mongoose.connect(config.mongoUri, {
    serverSelectionTimeoutMS: 10_000,
  });
  logger.info({ env: config.env }, "MongoDB connected");
  return mongoose.connection;
};

const disconnectDb = async () => {
  await mongoose.connection.close();
  logger.info("MongoDB connection closed");
};

module.exports = { connectDb, disconnectDb };
