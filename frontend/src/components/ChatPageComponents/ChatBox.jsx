import { useEffect, useRef, useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { FaPaperPlane, FaInfoCircle, FaEllipsisV } from "react-icons/fa";
import { toast } from "react-toastify";
import api from "../../api/instances";

const ChatBox = () => {
  const {
    user,
    selectedChat,
    messages,
    setMessages,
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
    if (selectedChat) {
      fetchMessages(selectedChat._id);
    } else {
      setMessages([]);
    }
  }, [selectedChat, fetchMessages, setMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setShowGroupMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSend = async () => {
    if (!newMessage.trim() || !selectedChat) return;
    await sendMessage(selectedChat._id, newMessage.trim());
    setNewMessage("");
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInputChange = (e) => {
    setNewMessage(e.target.value);
    if (selectedChat) {
      emitTyping(selectedChat._id);
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        emitStopTyping(selectedChat._id);
      }, 3000);
    }
  };

  const handleRename = async () => {
    if (!newGroupName.trim()) return;
    try {
      const { data } = await api.put("/api/chat/renamegroupchat", {
        chatId: selectedChat._id,
        chatName: newGroupName.trim(),
      });
      setShowRename(false);
      setNewGroupName("");
      // Update selectedChat in place (triggers re-render via reference)
      selectedChat.chatName = data.chatName;
      setMessages([...messages]);
      await fetchChats();
    } catch (error) {
      toast.error("Failed to rename group");
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await api.put("/api/chat/removefromgroup", {
        chatId: selectedChat._id,
        userId: user._id,
      });
      setShowGroupMenu(false);
      await fetchChats();
      window.location.reload();
    } catch (error) {
      toast.error("Failed to leave group");
    }
  };

  if (!selectedChat) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-800/30 rounded-xl">
        <div className="text-center">
          <p className="text-slate-400 text-lg">Select a chat to start messaging</p>
          <p className="text-slate-500 text-sm mt-2">💬</p>
        </div>
      </div>
    );
  }

  const chatName = selectedChat.isGroupChat
    ? selectedChat.chatName
    : selectedChat.users?.find((u) => u._id !== user._id)?.name || "Unknown";

  const otherUser = selectedChat.isGroupChat
    ? null
    : selectedChat.users?.find((u) => u._id !== user._id);

  const isOtherUserOnline = otherUser?.isOnline || false;
  const lastSeen = otherUser?.lastSeen;

  const formatLastSeen = (date) => {
    if (!date) return "";
    const lastSeenDate = new Date(date);
    const now = new Date();
    const diffMs = now - lastSeenDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;

    return lastSeenDate.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: lastSeenDate.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
    });
  };

  const isAdmin = selectedChat.groupAdmin?._id === user._id;

  // Date helper functions
  const getMessageDate = (createdAt) => {
    const date = new Date(createdAt);
    return date.toDateString();
  };

  const formatDate = (dateString) => {
    const today = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayString = yesterday.toDateString();

    if (dateString === today) return "Today";
    if (dateString === yesterdayString) return "Yesterday";

    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  };

  const isSameDate = (date1, date2) => {
    return new Date(date1).toDateString() === new Date(date2).toDateString();
  };

  return (
    <div className="flex-1 bg-slate-800/50 border border-slate-700 rounded-xl flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-slate-700 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {!selectedChat.isGroupChat && otherUser && (
            <div className="relative">
              <img
                src={otherUser.pic || "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg"}
                alt="avatar"
                className="w-10 h-10 rounded-full ring-2 ring-slate-600"
              />
              {isOtherUserOnline && (
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
              )}
            </div>
          )}
          <div>
            <span className="text-slate-100 font-bold text-lg">{chatName}</span>
            {!selectedChat.isGroupChat && otherUser && (
              <p className="text-xs text-slate-400">
                {isOtherUserOnline ? (
                  <span className="text-green-400">Online</span>
                ) : lastSeen ? (
                  `Last seen ${formatLastSeen(lastSeen)}`
                ) : (
                  ""
                )}
              </p>
            )}
          </div>
        </div>
        {selectedChat.isGroupChat && (
          <div ref={menuRef} className="relative">
            <button
              onClick={() => setShowGroupMenu((prev) => !prev)}
              className="p-2 hover:bg-slate-700 rounded-lg transition-colors text-slate-400 hover:text-slate-200"
            >
              <FaEllipsisV />
            </button>
            {showGroupMenu && (
              <div className="absolute right-0 mt-1 w-44 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-10 overflow-hidden">
                <button
                  onClick={() => {
                    setNewGroupName(chatName);
                    setShowRename(true);
                    setShowGroupMenu(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-700 transition-colors"
                >
                  Rename Group
                </button>
                <button
                  onClick={handleLeaveGroup}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-400 hover:bg-slate-700 hover:text-red-300 transition-colors"
                >
                  Leave Group
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loadingMessages ? (
          <p className="text-center text-slate-400">Loading messages...</p>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.sender._id === user._id;
            const showDateSeparator =
              index === 0 || !isSameDate(msg.createdAt, messages[index - 1].createdAt);
            const messageDate = getMessageDate(msg.createdAt);

            return (
              <div key={msg._id}>
                {/* Date Separator */}
                {showDateSeparator && (
                  <div className="flex items-center justify-center my-4">
                    <div className="bg-slate-700/50 text-slate-400 text-xs px-3 py-1 rounded-full">
                      {formatDate(messageDate)}
                    </div>
                  </div>
                )}
                {/* Message */}
                <div className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-xs md:max-w-md px-4 py-2.5 rounded-2xl ${
                      isMe
                        ? "bg-linear-to-br from-primary to-primary-hover text-white"
                        : "bg-slate-700 text-slate-100"
                    }`}
                  >
                    {!isMe && (
                      <p className="text-xs font-medium mb-1 text-primary">
                        {msg.sender.name}
                      </p>
                    )}
                    <p>{msg.content}</p>
                    <p className={`text-xs mt-1 ${isMe ? "text-indigo-200" : "text-slate-400"}`}>
                      {new Date(msg.createdAt).toLocaleTimeString([], {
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
          <div className="text-sm text-slate-400 italic">Someone is typing...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-slate-700 flex gap-2">
        <input
          type="text"
          value={newMessage}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          placeholder="Type a message..."
          className="input-field"
          disabled={sendingMessage}
        />
        <button
          onClick={handleSend}
          disabled={!newMessage.trim() || sendingMessage}
          className="btn-primary px-4"
        >
          <FaPaperPlane />
        </button>
      </div>

      {/* Rename Modal */}
      {showRename && (
        <div className="modal-overlay">
          <div className="modal-content p-6">
            <h3 className="font-bold text-xl mb-4 text-slate-100">Rename Group</h3>
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="input-field mb-4"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowRename(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleRename}
                className="btn-primary"
              >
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
