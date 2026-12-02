const asyncHandler = require("../utils/asyncHandler");
const { createMessage, listMessages } = require("../services/messageService");

const sendMessage = asyncHandler(async (req, res) => {
  const message = await createMessage(
    {
      chatId: req.body.chatId,
      senderId: req.user._id,
      content: req.body.content,
      clientId: req.body.clientId,
    },
    req.app.get("io"),
  );
  res.status(201).json(message);
});

const allMessages = asyncHandler(async (req, res) => {
  const result = await listMessages({
    chatId: req.params.chatId,
    userId: req.user._id,
    before: req.query.before,
    limit: req.query.limit,
  });
  res.json(result);
});

module.exports = { sendMessage, allMessages };
