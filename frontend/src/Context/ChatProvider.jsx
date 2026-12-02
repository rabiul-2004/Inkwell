import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "react-toastify";
import { io } from "socket.io-client";
import api, {
  AUTH_EVENT,
  getAccessToken,
  refreshSession,
  setAccessToken,
} from "../api/instances";

const ChatContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

/** Moves a chat to the top and stores its newest message. */
const bumpChat = (list, chatId, latestMessage) => {
  const index = list.findIndex((chat) => chat._id === chatId);
  if (index === -1) return list;

  const next = [...list];
  next[index] = {
    ...next[index],
    latestMessage,
    updatedAt: latestMessage?.createdAt || new Date().toISOString(),
  };
  const [chat] = next.splice(index, 1);
  next.unshift(chat);
  return next;
};

const ChatProvider = ({ children }) => {
  const [user, setUserState] = useState(null);
  const [authStatus, setAuthStatus] = useState("loading");
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedChat, setSelectedChat] = useState(null);
  const [chats, setChats] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());

  const socketRef = useRef(null);
  const userRef = useRef(null);
  const selectedChatRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    selectedChatRef.current = selectedChat;
  }, [selectedChat]);

  /** Sets the user and the derived auth status in one place. */
  const setUser = useCallback((nextUser) => {
    setUserState(nextUser || null);
    setAuthStatus(nextUser ? "authenticated" : "guest");
  }, []);

  /** Called by login/signup-verify with the token from the API response. */
  const loginUser = useCallback(
    (nextUser, accessToken) => {
      if (accessToken) setAccessToken(accessToken);
      setUser(nextUser);
    },
    [setUser],
  );

  const clearState = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setSelectedChat(null);
    setChats([]);
    setMessages([]);
    setTypingUsers([]);
    setOnlineUsers(new Set());
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // The cookie is cleared client-side even if the network call fails.
    } finally {
      clearState();
    }
  }, [clearState]);

  // Restore the session on a hard refresh using the httpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false;

    refreshSession()
      .then((data) => {
        if (cancelled) return;
        loginUser(data.user, data.accessToken);
      })
      .catch(() => {
        if (!cancelled) setUser(null);
      });

    return () => {
      cancelled = true;
    };
  }, [loginUser, setUser]);

  // The HTTP client emits this when a silent refresh fails mid-session.
  useEffect(() => {
    const handleAuthEvent = () => clearState();
    window.addEventListener(AUTH_EVENT, handleAuthEvent);
    return () => window.removeEventListener(AUTH_EVENT, handleAuthEvent);
  }, [clearState]);

  const fetchChats = useCallback(async () => {
    if (!userRef.current) return;
    try {
      const { data } = await api.get("/api/chat/fetchallchats");
      setChats(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Failed to load chats");
    }
  }, []);

  const fetchMessages = useCallback(async (chatId) => {
    if (!chatId) return;
    setLoadingMessages(true);
    try {
      const { data } = await api.get(`/api/message/${chatId}`);
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
    } catch {
      toast.error("Failed to load messages");
      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  }, []);

  const markAsRead = useCallback(async (chatId) => {
    const currentUser = userRef.current;
    if (!chatId || !currentUser) return;

    setChats((prev) =>
      prev.map((chat) =>
        chat._id === chatId
          ? {
              ...chat,
              unreadCount: { ...(chat.unreadCount || {}), [currentUser._id]: 0 },
            }
          : chat,
      ),
    );

    try {
      await api.put("/api/chat/markasread", { chatId });
    } catch {
      // Unread badges will resync on the next fetch.
    }
  }, []);

  const sendMessage = useCallback(async (chatId, content, clientId) => {
    const trimmed = String(content || "").trim();
    if (!chatId || !trimmed) return false;

    setSendingMessage(true);
    try {
      const { data } = await api.post("/api/message/sendmessage", {
        chatId,
        content: trimmed,
        clientId,
      });

      // The socket may also deliver this message; de-duplicate by id.
      setMessages((prev) =>
        prev.some((message) => message._id === data._id) ? prev : [...prev, data],
      );
      setChats((prev) => bumpChat(prev, chatId, data));
      socketRef.current?.emit("stopTyping", { chatId });
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to send message");
      return false;
    } finally {
      setSendingMessage(false);
    }
  }, []);

  const accessChat = useCallback(async (userId) => {
    try {
      const { data } = await api.post("/api/chat/accesschat", { userId });
      setChats((prev) => (prev.some((chat) => chat._id === data._id) ? prev : [data, ...prev]));
      setSelectedChat(data);
      return data;
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to open chat");
      return null;
    }
  }, []);

  const emitTyping = useCallback((chatId) => {
    socketRef.current?.emit("typing", { chatId });
  }, []);

  const emitStopTyping = useCallback((chatId) => {
    socketRef.current?.emit("stopTyping", { chatId });
  }, []);

  // One socket per authenticated session.
  useEffect(() => {
    if (authStatus !== "authenticated" || !user?._id) return undefined;

    const socket = io(API_URL, {
      auth: { token: getAccessToken() },
      withCredentials: true,
      transports: ["websocket", "polling"],
    });
    socketRef.current = socket;
    let handlingAuthError = false;

    socket.on("connect", () => {
      const currentChat = selectedChatRef.current;
      if (currentChat) socket.emit("chat:join", { chatId: currentChat._id });
      // Pick up anything missed while the socket was disconnected.
      fetchChats();
    });

    socket.on("connect_error", async (error) => {
      if (handlingAuthError || !String(error?.message || "").includes("unauthorized")) {
        return;
      }
      handlingAuthError = true;
      try {
        const data = await refreshSession();
        socket.auth = { token: data.accessToken };
        socket.connect();
      } catch {
        window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: { type: "logout" } }));
      } finally {
        handlingAuthError = false;
      }
    });

    socket.on("message:new", (incoming) => {
      if (!incoming?._id) return;
      const chatId = incoming.chat?._id || incoming.chat;
      const senderId = incoming.sender?._id || incoming.sender;
      const selfId = userRef.current?._id;

      setChats((prev) => {
        if (!prev.some((chat) => chat._id === chatId)) {
          fetchChats();
          return prev;
        }
        const index = prev.findIndex((chat) => chat._id === chatId);
        const chat = { ...prev[index], latestMessage: incoming, updatedAt: incoming.createdAt };

        if (selectedChatRef.current?._id !== chatId && senderId !== selfId) {
          chat.unreadCount = {
            ...(chat.unreadCount || {}),
            [selfId]: (chat.unreadCount?.[selfId] || 0) + 1,
          };
        }

        const next = [...prev];
        next[index] = chat;
        return bumpChat(next, chatId, incoming);
      });

      if (selectedChatRef.current?._id === chatId) {
        setMessages((prev) =>
          prev.some((message) => message._id === incoming._id) ? prev : [...prev, incoming],
        );
        if (senderId !== selfId) markAsRead(chatId);
      }
    });

    socket.on("userTyping", ({ chatId, userId }) => {
      if (selectedChatRef.current?._id !== chatId || userId === userRef.current?._id) return;
      setTypingUsers((prev) => (prev.includes(userId) ? prev : [...prev, userId]));
    });

    socket.on("userStopTyping", ({ chatId, userId }) => {
      if (selectedChatRef.current?._id !== chatId) return;
      setTypingUsers((prev) => prev.filter((id) => id !== userId));
    });

    socket.on("userOnline", ({ userId }) => {
      setOnlineUsers((prev) => new Set(prev).add(userId));
      setChats((prev) =>
        prev.map((chat) => ({
          ...chat,
          users: chat.users?.map((member) =>
            member._id === userId ? { ...member, isOnline: true } : member,
          ),
        })),
      );
    });

    socket.on("userOffline", ({ userId, lastSeen }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
      setChats((prev) =>
        prev.map((chat) => ({
          ...chat,
          users: chat.users?.map((member) =>
            member._id === userId ? { ...member, isOnline: false, lastSeen } : member,
          ),
        })),
      );
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [authStatus, user?._id, fetchChats, markAsRead]);

  // Join the selected chat's room so typing/presence events are scoped.
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !selectedChat?._id) return undefined;

    const chatId = selectedChat._id;
    socket.emit("chat:join", { chatId }, (response) => {
      if (response && response.ok === false) {
        toast.error("You no longer have access to this chat");
      }
    });

    return () => {
      socket.emit("chat:leave", { chatId });
      setTypingUsers([]);
    };
  }, [selectedChat?._id]);

  return (
    <ChatContext.Provider
      value={{
        user,
        authStatus,
        setUser,
        loginUser,
        logout,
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
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("ChatState must be used inside ChatProvider");
  }
  return context;
};

export default ChatProvider;
