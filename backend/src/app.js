const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const pinoHttp = require("pino-http");
const mongoose = require("mongoose");

const { config } = require("./config/env");
const logger = require("./lib/logger");
const AppError = require("./utils/AppError");
const { sanitizeRequest } = require("./middlewares/sanitize");
const { generalLimiter } = require("./middlewares/rateLimit");
const { notFound, errorHandler } = require("./middlewares/error");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const chatRoutes = require("./routes/chatRoutes");
const messageRoutes = require("./routes/messageRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

const createApp = () => {
  const app = express();

  app.set("trust proxy", config.trustProxy);
  app.disable("x-powered-by");

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  const corsOptions = {
    origin(origin, callback) {
      // Same-origin/curl requests have no Origin header.
      if (!origin) return callback(null, true);
      if (config.frontendUrls.includes(origin)) return callback(null, true);
      return callback(new AppError(403, "Origin not allowed", "CORS_DENIED"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  };

  app.use(cors(corsOptions));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(sanitizeRequest);
  app.use(compression());

  if (config.env !== "test") {
    app.use(
      pinoHttp({
        logger,
        autoLogging: {
          ignore: (req) => req.url === "/health" || req.url === "/",
        },
      }),
    );
  }

  app.get("/", (_req, res) => {
    res.json({ success: true, message: "Inkwell API is running" });
  });

  app.get("/health", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ok" : "degraded",
      db: dbReady ? "connected" : "disconnected",
      uptime: Math.round(process.uptime()),
    });
  });

  app.use("/api", generalLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/user", userRoutes);
  app.use("/api/chat", chatRoutes);
  app.use("/api/message", messageRoutes);
  app.use("/api/upload", uploadRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
