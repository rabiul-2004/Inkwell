const express = require("express");
const messageRouter = express.Router();
const validateUser = require("../middlewares/validateUser");
const { sendMessage, allMessages } = require("../controllers/messageController");

messageRouter.post("/sendmessage", validateUser, sendMessage);
messageRouter.get("/:chatId", validateUser, allMessages);

module.exports = messageRouter;
