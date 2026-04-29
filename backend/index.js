const express = require("express");
require("dotenv").config();
const cors = require("cors");
const connectMongodb = require("./lib/db");
const userRouter = require("./routes/userRoutes");
const chatRouter = require("./routes/chatRoutes");
const messageRouter = require("./routes/messageRoutes");
const http = require("http");
const { Server } = require("socket.io");
const User = require("./models/userModel");

const app = express();
app.use(cors());
app.use(express.json());
connectMongodb();

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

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
      const Chat = require("./models/ChatModel");
      const userChats = await Chat.find({
        users: user._id,
      }).populate("users");

      if (userChats) {
        userChats.forEach((chat) => {
          if (chat.users) {
            chat.users.forEach((u) => {
              if (u._id.toString() !== user._id.toString()) {
                io.to(u._id.toString()).emit("user_online", {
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

  socket.on("join_chat", (chatId) => {
    socket.join(chatId.toString());
  });

  socket.on("leave_chat", (chatId) => {
    socket.leave(chatId.toString());
  });

  socket.on("typing", ({ chatId }) => {
    socket.to(chatId.toString()).emit("user_typing", { chatId, userId: socket.id });
  });

  socket.on("stop_typing", ({ chatId }) => {
    socket.to(chatId.toString()).emit("user_stop_typing", { chatId, userId: socket.id });
  });

  socket.on("new_message", (message) => {
    const chat = message.chat;
    if (!chat || !chat.users) return;
    chat.users.forEach((userId) => {
      if (userId.toString() !== message.sender._id.toString()) {
        io.to(userId.toString()).emit("message_received", message);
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
          const Chat = require("./models/ChatModel");
          const userChats = await Chat.find({
            users: disconnectedUserId,
          }).populate("users");

          userChats.forEach((chat) => {
            if (chat.users) {
              chat.users.forEach((u) => {
                if (u._id.toString() !== disconnectedUserId) {
                  io.to(u._id.toString()).emit("user_offline", {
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

app.get("/", (req, res) => {
  return res.send("Server is running...");
});

app.use("/api/user", userRouter);
app.use("/api/chat", chatRouter);
app.use("/api/message", messageRouter);

const port = process.env.PORT;
server.listen(port, () => {
  console.log(`Server started on http://localhost:${port}`);
});
