const Chat = require("../models/ChatModel");
const User = require("../models/userModel");
const { serializeChat, serializeChats } = require("../utils/serializeChat");

const accessChat = async (req, res) => {
  const { userId } = req.body;
  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: "userId param not sent with request" });
  }

  let isChat = await Chat.find({
    isGroupChat: false,
    $and: [
      { users: { $elemMatch: { $eq: req.user._id } } },
      { users: { $elemMatch: { $eq: userId } } },
    ],
  })
    .populate("users", "-password")
    .populate("latestMessage");

  isChat = await User.populate(isChat, {
    path: "latestMessage.sender",
    select: "name pic email",
  });

  if (isChat.length > 0) {
    return res.send(serializeChat(isChat[0]));
  } else {
    let chatData = {
      chatName: "sender",
      isGroupChat: false,
      users: [req.user._id, userId],
    };

    try {
      const createdChat = await Chat.create(chatData);

      const FullChat = await Chat.findOne({ _id: createdChat._id }).populate(
        "users",
        "-password"
      );

      return res.send(serializeChat(FullChat));
    } catch (error) {
      return res.send(error);
    }
  }
};

const fetchAllChats = async (req, res) => {
  try {
    let allChats = await Chat.find({
      users: { $elemMatch: { $eq: req.user._id } },
    })
      .populate("users", "-password")
      .populate("groupAdmin", "-password")
      .populate("latestMessage")
      .sort({ updatedAt: -1 });

    allChats = await User.populate(allChats, {
      path: "latestMessage.sender",
      select: "name pic email",
    });

    // Add online status to users in chats
    allChats = allChats.map((chat) => {
      const chatObj = serializeChat(chat);
      if (chatObj.users) {
        chatObj.users = chatObj.users.map((user) => ({
          ...user,
          isOnline: user.isOnline || false,
          lastSeen: user.lastSeen || null,
        }));
      }
      return chatObj;
    });

    return res.send(allChats);
  } catch (error) {
    console.error(error);
    return res.json({ success: false, error });
  }
};

const createGroupChat = async (req, res) => {
  console.log(req.body);
  if (!req.body || !req.body.groupMembers || !req.body.chatName) {
    return res.json({ success: false, message: "All fields are mandatory" });
  }

  let groupMembers;
  try {
    groupMembers = typeof req.body.groupMembers === "string"
      ? JSON.parse(req.body.groupMembers)
      : req.body.groupMembers;
  } catch (e) {
    return res.status(400).json({ success: false, message: "Invalid groupMembers format" });
  }

  if (groupMembers.length < 2) {
    return res
      .status(400)
      .json({ success: false, message: "Minumum 3 people required" });
  }

  groupMembers.push(req.user);

  try {
    const groupChat = await Chat.create({
      chatName: req.body.chatName,
      users: groupMembers,
      isGroupChat: true,
      groupAdmin: req.user,
    });

    const fullGroupChat = await Chat.findOne({ _id: groupChat._id })
      .populate("users", "-password")
      .populate("groupAdmin", "-password");

    return res.json(serializeChat(fullGroupChat));
  } catch (error) {
    console.error(error);
    return res.send(error);
  }
};

const markChatAsRead = async (req, res) => {
  const { chatId } = req.body;

  if (!chatId) {
    return res.status(400).json({ success: false, message: "chatId required" });
  }

  try {
    const chat = await Chat.findById(chatId);
    if (!chat) {
      return res.status(404).json({ success: false, message: "Chat not found" });
    }

    if (!chat.users.includes(req.user._id)) {
      return res.status(403).json({ success: false, message: "Not authorized" });
    }

    chat.unreadCount.set(req.user._id.toString(), 0);
    await chat.save();

    return res.json({ success: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, error: error.message });
  }
};

const renameGroup = async (req, res) => {
  const { chatId, chatName } = req.body;

  if (!chatId || !chatName) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }
  try {
    const updatedChat = await Chat.findByIdAndUpdate(
      chatId,
      { chatName },
      { new: true }
    )
      .populate("users", "-password")
      .populate("groupAdmin", "-password");

    if (!updatedChat) {
      return res
        .status(404)
        .json({ success: false, message: "Chat Not Found" });
    }

    return res.json(serializeChat(updatedChat));
  } catch (error) {
    console.error(error);
  }
};

const addToGroup = async (req, res) => {
  const { chatId, userId } = req.body;

  if (!chatId || !userId) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }

  try {
    const updatedChat = await Chat.findByIdAndUpdate(
      chatId,
      {
        $push: { users: userId },
      },
      { new: true }
    )
      .populate("users", "-password")
      .populate("groupAdmin", "-password");
    if (!updatedChat) {
      return res
        .status(404)
        .json({ success: false, message: "Chat Not Found" });
    }

    return res.json(serializeChat(updatedChat));
  } catch (error) {
    console.error(error);
  }
};

const removeFromGroup = async (req, res) => {
  const { chatId, userId } = req.body;

  if (!chatId || !userId) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }

  try {
    const updatedChat = await Chat.findByIdAndUpdate(
      chatId,
      {
        $pull: { users: userId },
      },
      { new: true }
    )
      .populate("users", "-password")
      .populate("groupAdmin", "-password");
    if (!updatedChat) {
      return res
        .status(404)
        .json({ success: false, message: "Chat Not Found" });
    }

    return res.json(serializeChat(updatedChat));
  } catch (error) {
    console.error(error);
  }
};

module.exports = {
  accessChat,
  fetchAllChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  markChatAsRead,
};
