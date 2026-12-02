require("dotenv").config();

const http = require("http");
const { config } = require("./config/env");
const logger = require("./lib/logger");
const { connectDb, disconnectDb } = require("./lib/db");
const { ensureIndexes, resetPresence } = require("./lib/indexes");
const createApp = require("./app");
const { buildIo, initSockets } = require("./sockets");

let server;
let io;
let shuttingDown = false;

const start = async () => {
  await connectDb();

  // Indexes are safe to build automatically outside production. Production
  // deploys must run `npm run migrate` once before restarting.
  if (!config.isProduction) {
    await ensureIndexes();
  }
  await resetPresence();

  const app = createApp();
  server = http.createServer(app);
  io = buildIo(server);
  app.set("io", io);
  initSockets(io);

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, "0.0.0.0", resolve);
  });

  logger.info({ port: config.port, env: config.env }, "Inkwell API listening");

  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");

    const forceExit = setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, 10_000);
    forceExit.unref();

    try {
      if (io) io.close();
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      await disconnectDb();
      clearTimeout(forceExit);
      process.exit(0);
    } catch (error) {
      logger.error({ err: error }, "Error during shutdown");
      process.exit(1);
    }
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Unhandled promise rejection");
  });
};

start().catch((error) => {
  logger.fatal({ err: error }, "Failed to start server");
  process.exit(1);
});
