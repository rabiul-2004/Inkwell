const asyncHandler = require("../utils/asyncHandler");
const chatService = require("../services/chatService");

const accessChat = asyncHandler(async (req, res) => {
  const chat = await chatService.accessDirectChat(req.user, req.body.userId);
  res.json(chat);
});

const fetchAllChats = asyncHandler(async (req, res) => {
  const chats = await chatService.listChats(req.user._id, req.query.limit);
  res.json(chats);
});

const createGroupChat = asyncHandler(async (req, res) => {
  const chat = await chatService.createGroupChat(req.user, req.body);
  res.status(201).json(chat);
});

const renameGroup = asyncHandler(async (req, res) => {
  const chat = await chatService.renameGroup(req.user._id, req.body);
  res.json(chat);
});

const addToGroup = asyncHandler(async (req, res) => {
  const chat = await chatService.addToGroup(req.user._id, {
    chatId: req.body.chatId,
    memberId: req.body.userId,
  });
  res.json(chat);
});

const removeFromGroup = asyncHandler(async (req, res) => {
  const chat = await chatService.removeFromGroup(req.user._id, {
    chatId: req.body.chatId,
    memberId: req.body.userId,
  });
  res.json(chat);
});

const transferAdmin = asyncHandler(async (req, res) => {
  const chat = await chatService.transferAdmin(req.user._id, {
    chatId: req.body.chatId,
    memberId: req.body.userId,
  });
  res.json(chat);
});

const markAsRead = asyncHandler(async (req, res) => {
  const result = await chatService.markAsRead(req.user._id, req.body.chatId);
  res.json(result);
});

module.exports = {
  accessChat,
  fetchAllChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  transferAdmin,
  markAsRead,
};
