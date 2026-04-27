const express = require("express");
require("dotenv").config();
const cors = require("cors");
const connectMongodb = require("./lib/db");
const userRouter = require("./routes/userRoutes");
const chatRouter = require("./routes/chatRoutes");
const messageRouter = require("./routes/messageRoutes");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
app.use(cors());
app.use(express.json());
connectMongodb();

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  socket.on("setup", (user) => {
    socket.join(user._id.toString());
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

  socket.on("disconnect", () => {
    // cleanup if needed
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
