const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    chatName: { type: String, trim: true, required: true, maxlength: 80 },
    isGroupChat: { type: Boolean, default: false },
    users: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      required: true,
      validate: {
        validator: (users) => Array.isArray(users) && users.length >= 2,
        message: "A chat needs at least two members",
      },
    },
    latestMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
    groupAdmin: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    /** Map of userId -> unread message count. */
    unreadCount: { type: Map, of: Number, default: {} },
    /**
     * Stable key for direct chats ("<idA>_<idB>" with sorted ids). Together with
     * the sparse unique index below it prevents duplicate 1:1 conversations.
     */
    directKey: { type: String, unique: true, sparse: true, select: false },
  },
  { timestamps: true },
);

chatSchema.index({ users: 1 });
chatSchema.index({ updatedAt: -1 });

const Chat = mongoose.model("Chat", chatSchema);

module.exports = Chat;
