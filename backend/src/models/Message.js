const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, trim: true, required: true, maxlength: 2000 },
    chat: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true },
    /** Echoed back to the sender so the UI can reconcile optimistic messages. */
    clientId: { type: String, maxlength: 64, default: undefined },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

messageSchema.index({ chat: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });

const Message = mongoose.model("Message", messageSchema);

module.exports = Message;
