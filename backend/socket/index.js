const User = require("../models/userModel");
const Chat = require("../models/ChatModel");

/**
 * Setup Socket.io event handlers
 * @param {Object} io - Socket.io server instance
 */
const setupSocketHandlers = (io) => {
  // Track online users
  const onlineUsers = new Map();

  io.on("connection", (socket) => {
    socket.on("setup", async (user) => {
      if (!user || !user._id) return;

      socket.join(user._id.toString());
      onlineUsers.set(user._id.toString(), socket.id);

      // Mark user as online
      try {
        await User.findByIdAndUpdate(user._id, {
          isOnline: true,
          lastSeen: new Date(),
        });

        // Notify all users in chats that this user is online
        const userChats = await Chat.find({
          users: user._id,
        }).populate("users");

        if (userChats) {
          userChats.forEach((chat) => {
            if (chat.users) {
              chat.users.forEach((u) => {
                if (u._id.toString() !== user._id.toString()) {
                  io.to(u._id.toString()).emit("userOnline", {
                    userId: user._id,
                    isOnline: true,
                  });
                }
              });
            }
          });
        }
      } catch (error) {
        console.error("Error marking user online:", error);
      }
    });

    socket.on("joinChat", (chatId) => {
      socket.join(chatId.toString());
    });

    socket.on("leaveChat", (chatId) => {
      socket.leave(chatId.toString());
    });

    socket.on("typing", ({ chatId }) => {
      socket.to(chatId.toString()).emit("userTyping", { chatId, userId: socket.id });
    });

    socket.on("stopTyping", ({ chatId }) => {
      socket.to(chatId.toString()).emit("userStopTyping", { chatId, userId: socket.id });
    });

    socket.on("newMessage", (message) => {
      const chat = message.chat;
      if (!chat || !chat.users) return;
      chat.users.forEach((userId) => {
        if (userId.toString() !== message.sender._id.toString()) {
          io.to(userId.toString()).emit("messageReceived", message);
        }
      });
    });

    socket.on("disconnect", async () => {
      // Find which user disconnected
      let disconnectedUserId = null;
      for (const [userId, socketId] of onlineUsers.entries()) {
        if (socketId === socket.id) {
          disconnectedUserId = userId;
          onlineUsers.delete(userId);
          break;
        }
      }

      if (disconnectedUserId) {
        try {
          // Mark user as offline
          await User.findByIdAndUpdate(disconnectedUserId, {
            isOnline: false,
            lastSeen: new Date(),
          });

          // Notify all users in chats that this user is offline
          const user = await User.findById(disconnectedUserId);
          if (user) {
            // Get all chats this user is part of
            const userChats = await Chat.find({
              users: disconnectedUserId,
            }).populate("users");

            userChats.forEach((chat) => {
              if (chat.users) {
                chat.users.forEach((u) => {
                  if (u._id.toString() !== disconnectedUserId) {
                    io.to(u._id.toString()).emit("userOffline", {
                      userId: disconnectedUserId,
                      isOnline: false,
                      lastSeen: new Date(),
                    });
                  }
                });
              }
            });
          }
        } catch (error) {
          console.error("Error marking user offline:", error);
        }
      }
    });
  });

  return onlineUsers;
};

module.exports = { setupSocketHandlers };
