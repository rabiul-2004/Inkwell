import { useEffect, useRef, useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { FaEllipsisV, FaPaperPlane } from "react-icons/fa";
import { toast } from "react-toastify";
import api from "../../api/instances";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

const formatLastSeen = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const diffMinutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (diffMinutes < 1) return "just now";
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)}h ago`;
  if (diffMinutes < 10080) return `${Math.floor(diffMinutes / 1440)}d ago`;

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
};

const formatDateLabel = (value) => {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

  return date.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
  });
};

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

const ChatBox = () => {
  const {
    user,
    selectedChat,
    setSelectedChat,
    messages,
    loadingMessages,
    sendingMessage,
    typingUsers,
    fetchMessages,
    sendMessage,
    emitTyping,
    emitStopTyping,
    fetchChats,
  } = ChatState();

  const [newMessage, setNewMessage] = useState("");
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const [showRename, setShowRename] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (selectedChat?._id) {
      fetchMessages(selectedChat._id);
    }
    return () => {
      clearTimeout(typingTimeoutRef.current);
    };
  }, [selectedChat?._id, fetchMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowGroupMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSend = async () => {
    const content = newMessage.trim();
    if (!content || !selectedChat) return;

    const sent = await sendMessage(selectedChat._id, content, crypto.randomUUID?.());
    if (sent) setNewMessage("");
    clearTimeout(typingTimeoutRef.current);
    emitStopTyping(selectedChat._id);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (event) => {
    setNewMessage(event.target.value);
    if (!selectedChat) return;

    emitTyping(selectedChat._id);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitStopTyping(selectedChat._id), 3000);
  };

  const handleRename = async () => {
    if (!newGroupName.trim()) return;
    try {
      const { data } = await api.put("/api/chat/renamegroupchat", {
        chatId: selectedChat._id,
        chatName: newGroupName.trim(),
      });
      setSelectedChat(data);
      setShowRename(false);
      setNewGroupName("");
      await fetchChats();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to rename group");
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await api.put("/api/chat/removefromgroup", {
        chatId: selectedChat._id,
        userId: user._id,
      });
      setSelectedChat(null);
      setShowGroupMenu(false);
      await fetchChats();
      toast.success("You left the group");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to leave group");
    }
  };

  if (!selectedChat) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl bg-slate-800/30">
        <div className="text-center">
          <p className="text-lg text-slate-400">Select a chat to start messaging</p>
          <p className="mt-2 text-sm text-slate-500">💬</p>
        </div>
      </div>
    );
  }

  const otherUser = selectedChat.isGroupChat
    ? null
    : selectedChat.users?.find((member) => member._id !== user._id);

  const chatName = selectedChat.isGroupChat
    ? selectedChat.chatName
    : otherUser?.name || "Unknown";
  const isAdmin = selectedChat.groupAdmin?._id === user._id;

  return (
    <div className="flex flex-1 flex-col rounded-xl border border-slate-700 bg-slate-800/50">
      <div className="flex items-center justify-between border-b border-slate-700 p-4">
        <div className="flex min-w-0 items-center gap-3">
          {selectedChat.isGroupChat ? (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-primary-hover font-bold text-white">
              {chatName?.[0]?.toUpperCase() || "G"}
            </div>
          ) : (
            <div className="relative shrink-0">
              <img
                src={otherUser?.pic || DEFAULT_AVATAR}
                alt=""
                className="h-10 w-10 rounded-full ring-2 ring-slate-600"
              />
              {otherUser?.isOnline && (
                <div className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-800 bg-green-500 shadow-lg" />
              )}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-lg font-bold text-slate-100">{chatName}</p>
            {!selectedChat.isGroupChat && otherUser && (
              <p className="text-xs text-slate-400">
                {otherUser.isOnline ? (
                  <span className="text-green-400">Online</span>
                ) : otherUser.lastSeen ? (
                  `Last seen ${formatLastSeen(otherUser.lastSeen)}`
                ) : (
                  ""
                )}
              </p>
            )}
            {selectedChat.isGroupChat && (
              <p className="text-xs text-slate-400">
                {selectedChat.users?.length || 0} members
              </p>
            )}
          </div>
        </div>

        {selectedChat.isGroupChat && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowGroupMenu((prev) => !prev)}
              aria-label="Group options"
              aria-haspopup="menu"
              aria-expanded={showGroupMenu}
              className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-700 hover:text-slate-200"
            >
              <FaEllipsisV />
            </button>
            {showGroupMenu && (
              <div
                role="menu"
                className="absolute right-0 z-10 mt-1 w-48 overflow-hidden rounded-xl border border-slate-700 bg-slate-800 shadow-2xl"
              >
                {isAdmin && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setNewGroupName(chatName);
                      setShowRename(true);
                      setShowGroupMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-slate-300 transition-colors hover:bg-slate-700"
                  >
                    Rename Group
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLeaveGroup}
                  disabled={isAdmin}
                  title={isAdmin ? "Transfer ownership before leaving" : undefined}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-400 transition-colors hover:bg-slate-700 hover:text-red-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isAdmin ? "Transfer ownership first" : "Leave Group"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loadingMessages ? (
          <p className="text-center text-slate-400">Loading messages...</p>
        ) : messages.length === 0 ? (
          <p className="mt-8 text-center text-sm text-slate-500">
            No messages yet. Say hello 👋
          </p>
        ) : (
          messages.map((message, index) => {
            const senderId = message.sender?._id || message.sender;
            const isMe = senderId === user._id;
            const showDateSeparator =
              index === 0 || !sameDay(message.createdAt, messages[index - 1].createdAt);

            return (
              <div key={message._id || `${message.createdAt}-${index}`}>
                {showDateSeparator && (
                  <div className="my-4 flex items-center justify-center">
                    <div className="rounded-full bg-slate-700/50 px-3 py-1 text-xs text-slate-400">
                      {formatDateLabel(message.createdAt)}
                    </div>
                  </div>
                )}
                <div className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-xs rounded-2xl px-4 py-2.5 md:max-w-md ${
                      isMe
                        ? "bg-linear-to-br from-primary to-primary-hover text-white"
                        : "bg-slate-700 text-slate-100"
                    }`}
                  >
                    {!isMe && message.sender?.name && (
                      <p className="mb-1 text-xs font-medium text-primary">
                        {message.sender.name}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    <p
                      className={`mt-1 text-xs ${
                        isMe ? "text-indigo-200" : "text-slate-400"
                      }`}
                    >
                      {new Date(message.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        {typingUsers.length > 0 && (
          <p className="text-sm italic text-slate-400">Someone is typing...</p>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="flex gap-2 border-t border-slate-700 p-4">
        <input
          type="text"
          value={newMessage}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          aria-label="Message"
          className="input-field"
          disabled={sendingMessage}
          maxLength={2000}
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={!newMessage.trim() || sendingMessage}
          aria-label="Send message"
          className="btn-primary px-4"
        >
          <FaPaperPlane />
        </button>
      </div>

      {showRename && (
        <div className="modal-overlay">
          <div className="modal-content p-6">
            <h3 className="mb-4 text-xl font-bold text-slate-100">Rename Group</h3>
            <input
              type="text"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
              className="input-field mb-4"
              maxLength={80}
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRename(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={handleRename} className="btn-primary">
                Rename
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatBox;
