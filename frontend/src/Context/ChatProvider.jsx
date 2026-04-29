import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import io from "socket.io-client";
import api from "../api/instances";

const ChatContext = createContext();

const ChatProvider = ({ children }) => {
  const [user, setUser] = useState("");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedChat, setSelectedChat] = useState(null);
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const socketRef = useRef(null);

  useEffect(() => {
    const userInfo = JSON.parse(localStorage.getItem("userInfo"));
    setUser(userInfo);
  }, []);

  const fetchChats = useCallback(async () => {
    try {
      const { data } = await api.get("/api/chat/fetchallchats");
      setChats(data);
    } catch (error) {
      toast.error("Failed to fetch chats");
    }
  }, []);

  const fetchMessages = useCallback(async (chatId) => {
    setLoadingMessages(true);
    try {
      const { data } = await api.get(`/api/message/${chatId}`);
      setMessages(data);
    } catch (error) {
      toast.error("Failed to fetch messages");
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const sendMessage = useCallback(async (chatId, content) => {
    if (!content.trim()) return;
    setSendingMessage(true);
    try {
      const { data } = await api.post("/api/message/sendmessage", {
        content,
        chatId,
      });
      setMessages((prev) => [...prev, data]);
      if (socketRef.current) {
        socketRef.current.emit("new_message", data);
        socketRef.current.emit("stop_typing", { chatId });
      }
    } catch (error) {
      toast.error("Failed to send message");
    } finally {
      setSendingMessage(false);
    }
  }, []);

  const accessChat = useCallback(async (userId) => {
    try {
      const { data } = await api.post("/api/chat/accesschat", { userId });
      if (!chats.find((c) => c._id === data._id)) {
        setChats((prev) => [data, ...prev]);
      }
      setSelectedChat(data);
      return data;
    } catch (error) {
      toast.error("Failed to access chat");
    }
  }, [chats]);

  const emitTyping = useCallback((chatId) => {
    if (socketRef.current) {
      socketRef.current.emit("typing", { chatId });
    }
  }, []);

  const emitStopTyping = useCallback((chatId) => {
    if (socketRef.current) {
      socketRef.current.emit("stop_typing", { chatId });
    }
  }, []);

  const markAsRead = useCallback(async (chatId) => {
    try {
      await api.put("/api/chat/markasread", { chatId });
      setChats((prev) =>
        prev.map((c) => {
          if (c._id === chatId) {
            const countObj = c.unreadCount || {};
            const newUnread = new Map(
              typeof countObj.entries === "function"
                ? Array.from(countObj.entries())
                : Object.entries(countObj)
            );
            newUnread.set(user._id, 0);
            return { ...c, unreadCount: newUnread };
          }
          return c;
        })
      );
    } catch (error) {
      // silent fail - not critical
    }
  }, [user?._id]);

  useEffect(() => {
    if (!user?._id) return;

    const socket = io(import.meta.env.VITE_API_URL, {
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("setup", user);
    });

    socket.on("message_received", (newMessage) => {
      if (selectedChat && selectedChat._id === newMessage.chat._id) {
        setMessages((prev) => {
          if (prev.find((m) => m._id === newMessage._id)) return prev;
          return [...prev, newMessage];
        });
      } else {
        // Increment unread count for this chat in local state
        setChats((prev) =>
          prev.map((c) => {
            if (c._id === newMessage.chat._id) {
              const countMap = c.unreadCount || {};
              const currentCount =
                (typeof countMap.get === "function"
                  ? countMap.get(user._id)
                  : countMap[user._id]) || 0;
              const newUnread = new Map(
                typeof countMap.entries === "function"
                  ? Array.from(countMap.entries())
                  : Object.entries(countMap)
              );
              newUnread.set(user._id, currentCount + 1);
              return { ...c, unreadCount: newUnread };
            }
            return c;
          })
        );
      }
    });

    socket.on("user_typing", ({ chatId, userId }) => {
      if (selectedChat && selectedChat._id === chatId && userId !== user._id) {
        setTypingUsers((prev) => {
          if (prev.includes(userId)) return prev;
          return [...prev, userId];
        });
      }
    });

    socket.on("user_stop_typing", ({ chatId, userId }) => {
      if (selectedChat && selectedChat._id === chatId) {
        setTypingUsers((prev) => prev.filter((id) => id !== userId));
      }
    });

    socket.on("user_online", ({ userId }) => {
      setOnlineUsers((prev) => new Set([...prev, userId]));
      // Update chats with new online status
      setChats((prev) =>
        prev.map((chat) => ({
          ...chat,
          users: chat.users.map((u) =>
            u._id === userId ? { ...u, isOnline: true } : u
          ),
        }))
      );
    });

    socket.on("user_offline", ({ userId, lastSeen }) => {
      setOnlineUsers((prev) => {
        const newSet = new Set(prev);
        newSet.delete(userId);
        return newSet;
      });
      // Update chats with new offline status
      setChats((prev) =>
        prev.map((chat) => ({
          ...chat,
          users: chat.users.map((u) =>
            u._id === userId ? { ...u, isOnline: false, lastSeen } : u
          ),
        }))
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [user?._id, selectedChat, fetchChats]);

  useEffect(() => {
    if (!selectedChat || !socketRef.current) return;

    socketRef.current.emit("join_chat", selectedChat._id);

    return () => {
      if (socketRef.current) {
        socketRef.current.emit("leave_chat", selectedChat._id);
      }
      setTypingUsers([]);
    };
  }, [selectedChat?._id]);

  return (
    <ChatContext.Provider
      value={{
        user,
        setUser,
        isDrawerOpen,
        setIsDrawerOpen,
        selectedChat,
        setSelectedChat,
        chats,
        setChats,
        messages,
        setMessages,
        loadingMessages,
        sendingMessage,
        typingUsers,
        onlineUsers,
        fetchChats,
        fetchMessages,
        sendMessage,
        accessChat,
        emitTyping,
        emitStopTyping,
        markAsRead,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const ChatState = () => {
  return useContext(ChatContext);
};

export default ChatProvider;
