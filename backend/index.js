const express = require("express");
require("dotenv").config();
const cors = require("cors");
const connectMongodb = require("./lib/db");
const userRouter = require("./routes/userRoutes");
const chatRouter = require("./routes/chatRoutes");
const messageRouter = require("./routes/messageRoutes");
const http = require("http");
const { Server } = require("socket.io");
const { validateEnv } = require("./config/env");
const { setupSocketHandlers } = require("./socket");

// Validate environment variables
validateEnv();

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

// Setup Socket.io handlers
setupSocketHandlers(io);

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
