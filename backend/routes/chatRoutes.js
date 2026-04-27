const expreess = require("express");
const chatRouter = expreess.Router();
const validateUser = require("../middlewares/validateUser");
const {
  accessChat,
  fetchAllChats,
  createGroupChat,
  renameGroup,
  addToGroup,
  removeFromGroup,
  markChatAsRead,
} = require("../controllers/chatController");

chatRouter.post("/accesschat", validateUser, accessChat);
chatRouter.get("/fetchallchats", validateUser, fetchAllChats);
chatRouter.post("/creategroupchat", validateUser, createGroupChat);
chatRouter.put("/renamegroupchat", validateUser, renameGroup);
chatRouter.put("/addtogroup", validateUser, addToGroup);
chatRouter.put("/removefromgroup", validateUser, removeFromGroup);
chatRouter.put("/markasread", validateUser, markChatAsRead);

module.exports = chatRouter;
