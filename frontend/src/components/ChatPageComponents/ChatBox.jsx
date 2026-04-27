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
      <div className="flex-1 flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-gray-500">Select a chat to start messaging</p>
      </div>
    );
  }

  const chatName = selectedChat.isGroupChat
    ? selectedChat.chatName
    : selectedChat.users?.find((u) => u._id !== user._id)?.name || "Unknown";

  const isAdmin = selectedChat.groupAdmin?._id === user._id;

  return (
    <div className="flex-1 bg-white rounded-lg shadow flex flex-col">
      {/* Header */}
      <div className="p-4 border-b font-bold text-lg flex items-center justify-between">
        <span>{chatName}</span>
        {selectedChat.isGroupChat && (
          <div ref={menuRef} className="relative">
            <button
              onClick={() => setShowGroupMenu((prev) => !prev)}
              className="p-2 hover:bg-gray-100 rounded"
            >
              <FaEllipsisV />
            </button>
            {showGroupMenu && (
              <div className="absolute right-0 mt-1 w-40 bg-white border rounded shadow z-10">
                <button
                  onClick={() => {
                    setNewGroupName(chatName);
                    setShowRename(true);
                    setShowGroupMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50"
                >
                  Rename Group
                </button>
                <button
                  onClick={handleLeaveGroup}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 text-red-500"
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
          <p className="text-center text-gray-500">Loading messages...</p>
        ) : (
          messages.map((msg) => {
            const isMe = msg.sender._id === user._id;
            return (
              <div
                key={msg._id}
                className={`flex ${isMe ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-xs md:max-w-md px-4 py-2 rounded-lg ${
                    isMe
                      ? "bg-blue-500 text-white"
                      : "bg-gray-200 text-gray-900"
                  }`}
                >
                  {!isMe && (
                    <p className="text-xs font-medium mb-1 text-blue-600">
                      {msg.sender.name}
                    </p>
                  )}
                  <p>{msg.content}</p>
                  <p className={`text-xs mt-1 ${isMe ? "text-blue-100" : "text-gray-500"}`}>
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        {typingUsers.length > 0 && (
          <div className="text-sm text-gray-500 italic">Someone is typing...</div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t flex gap-2">
        <input
          type="text"
          value={newMessage}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          placeholder="Type a message..."
          className="flex-1 p-2 border rounded"
          disabled={sendingMessage}
        />
        <button
          onClick={handleSend}
          disabled={!newMessage.trim() || sendingMessage}
          className="bg-blue-500 text-white p-2 rounded disabled:opacity-50"
        >
          <FaPaperPlane />
        </button>
      </div>

      {/* Rename Modal */}
      {showRename && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg shadow-lg w-80 p-4">
            <h3 className="font-bold text-lg mb-3">Rename Group</h3>
            <input
              type="text"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="w-full p-2 border rounded mb-3"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowRename(false)}
                className="px-4 py-2 border rounded"
              >
                Cancel
              </button>
              <button
                onClick={handleRename}
                className="px-4 py-2 bg-blue-500 text-white rounded"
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
