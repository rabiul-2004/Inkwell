const { z } = require("zod");
const { Server } = require("socket.io");
const { config } = require("../config/env");
const User = require("../models/User");
const Chat = require("../models/Chat");
const logger = require("../lib/logger");
const { verifyAccessToken } = require("../utils/tokens");
const { extractBearer } = require("../middlewares/auth");
const presence = require("../services/presenceService");
const { createMessage } = require("../services/messageService");
const { assertMember } = require("../services/chatService");

const chatIdSchema = z.object({ chatId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const typingSchema = chatIdSchema;
const messageSchema = z
  .object({
    chatId: z.string().regex(/^[a-f\d]{24}$/i),
    content: z.string().min(1).max(2000),
    clientId: z.string().max(64).optional(),
  })
  .strict();

const MESSAGE_WINDOW_MS = 10_000;
const MESSAGE_LIMIT = 20;

const buildIo = (httpServer) =>
  new Server(httpServer, {
    cors: {
      origin: config.frontendUrls,
      credentials: true,
      methods: ["GET", "POST"],
    },
    transports: ["websocket", "polling"],
    maxHttpBufferSize: 100 * 1024,
  });

/**
 * Broadcasts presence to everyone who shares at least one chat with the user.
 */
const notifyPresence = async (io, userId, isOnline, lastSeen) => {
  const chats = await Chat.find({ users: userId }).select("users").lean();
  const recipients = new Set();
  for (const chat of chats) {
    for (const member of chat.users) {
      const id = member.toString();
      if (id !== userId.toString()) recipients.add(id);
    }
  }

  const payload = { userId, isOnline, lastSeen: lastSeen || null };
  const event = isOnline ? "userOnline" : "userOffline";
  for (const id of recipients) io.to(`user:${id}`).emit(event, payload);
};

const initSockets = (io) => {
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        extractBearer(socket.handshake.headers.authorization) ||
        socket.handshake.query?.token;

      if (!token) throw new Error("missing token");
      const payload = verifyAccessToken(token);
      if (payload.type !== "access" || !payload.sub) throw new Error("wrong token type");

      const user = await User.findById(payload.sub).select("name pic tokenVersion");
      if (!user) throw new Error("user not found");
      if ((user.tokenVersion || 0) !== Number(payload.ver || 0)) throw new Error("revoked");

      socket.data.user = {
        _id: user._id.toString(),
        name: user.name,
        pic: user.pic,
      };
      socket.data.chatIds = new Set();
      socket.data.messageEvents = [];
      return next();
    } catch {
      return next(new Error("unauthorized"));
    }
  });

  io.on("connection", async (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user._id}`);

    // Claim the presence slot synchronously, before any await, so a client that
    // emits immediately after "connect" cannot race the handler registration
    // below and lose its first event.
    const { firstConnection } = presence.add(user._id, socket.id);

    /** Wraps a handler so a bad payload can never crash the process. */
    const safe = (handler) => async (payload, ack) => {
      try {
        await handler(payload, ack);
      } catch (error) {
        const isValidationError = error instanceof z.ZodError;
        if (!error.expected && !isValidationError) {
          logger.error({ err: error, userId: user._id }, "Socket handler failed");
        }
        if (typeof ack === "function") {
          ack({
            ok: false,
            error: {
              code: isValidationError ? "VALIDATION_ERROR" : error.code || "SOCKET_ERROR",
              message:
                error.expected || isValidationError
                  ? error.message || "Invalid payload"
                  : "Request failed",
            },
          });
        }
      }
    };

    socket.on(
      "chat:join",
      safe(async (payload, ack) => {
        const { chatId } = chatIdSchema.parse(payload);
        await assertMember(chatId, user._id);
        socket.join(`chat:${chatId}`);
        socket.data.chatIds.add(chatId);
        if (typeof ack === "function") ack({ ok: true });
      }),
    );

    socket.on("chat:leave", (payload) => {
      const parsed = chatIdSchema.safeParse(payload);
      if (!parsed.success) return;
      socket.leave(`chat:${parsed.data.chatId}`);
      socket.data.chatIds.delete(parsed.data.chatId);
    });

    socket.on("typing", (payload) => {
      const parsed = typingSchema.safeParse(payload);
      if (!parsed.success) return;
      const { chatId } = parsed.data;
      if (!socket.data.chatIds.has(chatId)) return;
      socket.to(`chat:${chatId}`).emit("userTyping", {
        chatId,
        userId: user._id,
        name: user.name,
      });
    });

    socket.on("stopTyping", (payload) => {
      const parsed = typingSchema.safeParse(payload);
      if (!parsed.success) return;
      const { chatId } = parsed.data;
      if (!socket.data.chatIds.has(chatId)) return;
      socket.to(`chat:${chatId}`).emit("userStopTyping", {
        chatId,
        userId: user._id,
      });
    });

    socket.on(
      "message:send",
      safe(async (payload, ack) => {
        const now = Date.now();
        socket.data.messageEvents = socket.data.messageEvents.filter(
          (time) => now - time < MESSAGE_WINDOW_MS,
        );
        if (socket.data.messageEvents.length >= MESSAGE_LIMIT) {
          const error = new Error("You are sending messages too quickly");
          error.expected = true;
          error.code = "RATE_LIMITED";
          throw error;
        }
        socket.data.messageEvents.push(now);

        const data = messageSchema.parse(payload);
        const message = await createMessage({ ...data, senderId: user._id }, io);
        if (typeof ack === "function") ack({ ok: true, message });
      }),
    );

    socket.on("disconnect", async () => {
      try {
        const { lastConnection } = presence.remove(user._id, socket.id);
        if (!lastConnection) return;

        const lastSeen = new Date();
        await User.updateOne({ _id: user._id }, { isOnline: false, lastSeen });
        await notifyPresence(io, user._id, false, lastSeen);
      } catch (error) {
        logger.error({ err: error, userId: user._id }, "Failed to mark user offline");
      }
    });

    // Handlers are registered; now persist and announce the online transition.
    if (firstConnection) {
      try {
        const now = new Date();
        await User.updateOne({ _id: user._id }, { isOnline: true, lastSeen: now });
        await notifyPresence(io, user._id, true, now);
      } catch (error) {
        logger.error({ err: error, userId: user._id }, "Failed to mark user online");
      }
    }
  });

  return io;
};

module.exports = { initSockets, buildIo };
