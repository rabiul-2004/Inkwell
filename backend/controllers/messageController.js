const Message = require("../models/messageModel");
const Chat = require("../models/ChatModel");

const sendMessage = async (req, res) => {
  const { content, chatId } = req.body;

  if (!content || !chatId) {
    return res
      .status(400)
      .json({ success: false, message: "All fields required" });
  }

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res
        .status(404)
        .json({ success: false, message: "Chat not found" });
    }

    if (!chat.users.includes(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    const newMessage = await Message.create({
      sender: req.user._id,
      content,
      chat: chatId,
    });

    await Chat.findByIdAndUpdate(chatId, { latestMessage: newMessage._id });

    // Increment unread count for all users except the sender
    for (const userId of chat.users) {
      if (userId.toString() !== req.user._id.toString()) {
        const chatToUpdate = await Chat.findById(chatId);
        chatToUpdate.unreadCount.set(userId.toString(), (chatToUpdate.unreadCount.get(userId.toString()) || 0) + 1);
        await chatToUpdate.save();
      }
    }

    const populatedMessage = await Message.findById(newMessage._id)
      .populate("sender", "name pic")
      .populate("chat");

    return res.json(populatedMessage);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

const allMessages = async (req, res) => {
  const { chatId } = req.params;

  if (!chatId) {
    return res
      .status(400)
      .json({ success: false, message: "chatId required" });
  }

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res
        .status(404)
        .json({ success: false, message: "Chat not found" });
    }

    if (!chat.users.includes(req.user._id)) {
      return res
        .status(403)
        .json({ success: false, message: "Not authorized" });
    }

    const messages = await Message.find({ chat: chatId })
      .populate("sender", "name pic")
      .sort({ createdAt: 1 });

    return res.json(messages);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

module.exports = { sendMessage, allMessages };
