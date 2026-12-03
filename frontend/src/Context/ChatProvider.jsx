import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { AUTH_EVENT, getAccessToken, refreshSession } from "../api/instances";
import { queryClient } from "../app/queryClient";
import { authApi } from "../features/auth/api";
import { useSessionStore } from "../features/auth/sessionStore";
import { chatApi } from "../features/chat/api";
import { chatKeys } from "../features/chat/chatKeys";
import {
  appendMessage,
  applyPresence,
  bumpChat,
  clearUnread,
  incrementUnread,
} from "../features/chat/chatUtils";
import { useChatUiStore } from "../features/chat/uiStore";
import { connectSocket, disconnectSocket } from "../lib/socket";

const ChatContext = createContext(null);

/** Sends a socket event and resolves with the server's acknowledgement. */
const emitWithAck = (socket, event, payload) =>
  new Promise((resolve, reject) => {
    socket.timeout(6000).emit(event, payload, (timeoutError, response) => {
      if (timeoutError) {
        const error = new Error("The connection timed out");
        error.code = "SOCKET_TIMEOUT";
        reject(error);
        return;
      }
      if (!response?.ok) {
        const error = new Error(response?.error?.message || "Message could not be sent");
        error.code = response?.error?.code;
        reject(error);
        return;
      }
      resolve(response.message);
    });
  });

const ChatProvider = ({ children }) => {
  const user = useSessionStore((state) => state.user);
  const authStatus = useSessionStore((state) => state.status);
  const setSession = useSessionStore((state) => state.setSession);
  const clearSession = useSessionStore((state) => state.clearSession);

  const selectedChat = useChatUiStore((state) => state.selectedChat);
  const isDrawerOpen = useChatUiStore((state) => state.isDrawerOpen);
  const typingUsers = useChatUiStore((state) => state.typingUsers);
  const onlineUsers = useChatUiStore((state) => state.onlineUsers);
  const setSelectedChat = useChatUiStore((state) => state.setSelectedChat);
  const setIsDrawerOpen = useChatUiStore((state) => state.setIsDrawerOpen);
  const addTypingUser = useChatUiStore((state) => state.addTypingUser);
  const removeTypingUser = useChatUiStore((state) => state.removeTypingUser);
  const clearTyping = useChatUiStore((state) => state.clearTyping);
  const setOnline = useChatUiStore((state) => state.setOnline);
  const setOffline = useChatUiStore((state) => state.setOffline);
  const resetUi = useChatUiStore((state) => state.reset);

  const [sendingMessage, setSendingMessage] = useState(false);
  const socketRef = useRef(null);
  const userRef = useRef(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Restore the session on a hard refresh using the httpOnly refresh cookie.
  useEffect(() => {
    let cancelled = false;

    refreshSession()
      .then((data) => {
        if (!cancelled) setSession(data.user, data.accessToken);
      })
      .catch(() => {
        if (!cancelled) useSessionStore.getState().clearSession();
      });

    return () => {
      cancelled = true;
    };
  }, [setSession]);

  const resetClientState = useCallback(() => {
    disconnectSocket();
    socketRef.current = null;
    clearSession();
    resetUi();
    queryClient.clear();
  }, [clearSession, resetUi]);

  // The HTTP client emits this when a silent refresh fails mid-session.
  useEffect(() => {
    const handleAuthEvent = () => resetClientState();
    window.addEventListener(AUTH_EVENT, handleAuthEvent);
    return () => window.removeEventListener(AUTH_EVENT, handleAuthEvent);
  }, [resetClientState]);

  const chatsQuery = useQuery({
    queryKey: chatKeys.list(),
    queryFn: chatApi.list,
    enabled: authStatus === "authenticated" && Boolean(user?._id),
  });

  const activeChatId = selectedChat?._id;

  const messagesQuery = useInfiniteQuery({
    queryKey: chatKeys.messages(activeChatId),
    queryFn: ({ pageParam }) => chatApi.messages(activeChatId, pageParam),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) => lastPage?.nextCursor || undefined,
    enabled: Boolean(activeChatId) && authStatus === "authenticated",
  });

  const chats = chatsQuery.data ?? [];
  // Pages arrive newest-first; flip them so the UI renders oldest to newest.
  const messagePages = messagesQuery.data?.pages;
  const messages = useMemo(
    () =>
      (messagePages ?? [])
        .slice()
        .reverse()
        .flatMap((page) => page?.messages ?? []),
    [messagePages],
  );
  const loadingMessages = Boolean(activeChatId) && messagesQuery.isPending;
  const hasMoreMessages = Boolean(messagesQuery.hasNextPage);
  const loadingOlderMessages = messagesQuery.isFetchingNextPage;

  const loginUser = useCallback(
    (nextUser, accessToken) => setSession(nextUser, accessToken),
    [setSession],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // The cookie is cleared client-side even if the network call fails.
    } finally {
      resetClientState();
    }
  }, [resetClientState]);

  const fetchChats = useCallback(
    () => queryClient.invalidateQueries({ queryKey: chatKeys.list() }),
    [],
  );

  const fetchMessages = useCallback(
    (chatId) =>
      chatId
        ? queryClient.invalidateQueries({ queryKey: chatKeys.messages(chatId) })
        : Promise.resolve(),
    [],
  );

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = messagesQuery;

  const fetchOlderMessages = useCallback(() => {
    if (!hasNextPage || isFetchingNextPage) return Promise.resolve();
    return fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const markAsRead = useCallback(async (chatId) => {
    const selfId = userRef.current?._id;
    if (!chatId || !selfId) return;

    queryClient.setQueryData(chatKeys.list(), (previous) =>
      Array.isArray(previous)
        ? previous.map((chat) => (chat._id === chatId ? clearUnread(chat, selfId) : chat))
        : previous,
    );

    try {
      await chatApi.markAsRead(chatId);
    } catch {
      // Unread badges will resync on the next fetch.
      queryClient.invalidateQueries({ queryKey: chatKeys.list() });
    }
  }, []);

  const appendToCaches = useCallback((chatId, message) => {
    queryClient.setQueryData(chatKeys.messages(chatId), (previous) => {
      if (!previous?.pages?.length) return previous;
      const [newest, ...rest] = previous.pages;
      return {
        ...previous,
        pages: [
          { ...newest, messages: appendMessage(newest.messages ?? [], message) },
          ...rest,
        ],
      };
    });

    queryClient.setQueryData(chatKeys.list(), (previous) => {
      if (!Array.isArray(previous)) return previous;
      if (!previous.some((chat) => chat._id === chatId)) return previous;
      return bumpChat(previous, chatId, message);
    });
  }, []);

  const sendMessage = useCallback(
    async (chatId, content, clientId) => {
      const trimmed = String(content || "").trim();
      if (!chatId || !trimmed) return false;

      setSendingMessage(true);
      const payload = { chatId, content: trimmed, clientId };

      try {
        let message;
        const socket = socketRef.current;

        // Socket delivery is instant; REST is the fallback when offline.
        if (socket?.connected) {
          try {
            message = await emitWithAck(socket, "message:send", payload);
          } catch (error) {
            if (error.code !== "SOCKET_TIMEOUT") throw error;
            message = await chatApi.send(payload);
          }
        } else {
          message = await chatApi.send(payload);
        }

        appendToCaches(chatId, message);
        socket?.emit("stopTyping", { chatId });
        return true;
      } catch (error) {
        toast.error(error.message || "Failed to send message");
        return false;
      } finally {
        setSendingMessage(false);
      }
    },
    [appendToCaches],
  );

  const accessChat = useCallback(
    async (userId) => {
      try {
        const chat = await chatApi.access(userId);
        queryClient.setQueryData(chatKeys.list(), (previous) => {
          if (!Array.isArray(previous)) return [chat];
          return previous.some((item) => item._id === chat._id) ? previous : [chat, ...previous];
        });
        setSelectedChat(chat);
        return chat;
      } catch (error) {
        toast.error(error.response?.data?.message || "Failed to open chat");
        return null;
      }
    },
    [setSelectedChat],
  );

  const emitTyping = useCallback((chatId) => {
    socketRef.current?.emit("typing", { chatId });
  }, []);

  const emitStopTyping = useCallback((chatId) => {
    socketRef.current?.emit("stopTyping", { chatId });
  }, []);

  // One socket per authenticated session.
  useEffect(() => {
    if (authStatus !== "authenticated" || !user?._id) return undefined;

    const socket = connectSocket();
    socketRef.current = socket;

    const handleConnect = () => {
      const currentChat = useChatUiStore.getState().selectedChat;
      if (currentChat) {
        socket.emit("chat:join", { chatId: currentChat._id });
        // Pull the active history again so messages sent while we were offline
        // appear without needing to reselect the chat.
        queryClient.invalidateQueries({ queryKey: chatKeys.messages(currentChat._id) });
      }
      // Pick up anything missed while the socket was disconnected.
      queryClient.invalidateQueries({ queryKey: chatKeys.list() });
    };

    const handleMessage = (incoming) => {
      if (!incoming?._id) return;

      const chatId = incoming.chat?._id || incoming.chat;
      const senderId = incoming.sender?._id || incoming.sender;
      const selfId = userRef.current?._id;
      const currentChatId = useChatUiStore.getState().selectedChat?._id;

      queryClient.setQueryData(chatKeys.list(), (previous) => {
        if (!Array.isArray(previous)) return previous;
        if (!previous.some((chat) => chat._id === chatId)) {
          queryClient.invalidateQueries({ queryKey: chatKeys.list() });
          return previous;
        }

        const next = previous.map((chat) => {
          if (chat._id !== chatId) return chat;
          const withLatest = {
            ...chat,
            latestMessage: incoming,
            updatedAt: incoming.createdAt,
          };
          return currentChatId !== chatId && senderId !== selfId
            ? incrementUnread(withLatest, selfId)
            : withLatest;
        });

        return bumpChat(next, chatId, incoming);
      });

      if (currentChatId === chatId) {
        queryClient.setQueryData(chatKeys.messages(chatId), (previous) => {
          if (!previous?.pages?.length) return previous;
          const [newest, ...rest] = previous.pages;
          return {
            ...previous,
            pages: [
              { ...newest, messages: appendMessage(newest.messages ?? [], incoming) },
              ...rest,
            ],
          };
        });
        if (senderId !== selfId) markAsRead(chatId);
      }
    };

    const handleTyping = ({ chatId, userId }) => {
      if (userId === userRef.current?._id) return;
      if (useChatUiStore.getState().selectedChat?._id === chatId) addTypingUser(userId);
    };

    const handleStopTyping = ({ chatId, userId }) => {
      if (useChatUiStore.getState().selectedChat?._id === chatId) removeTypingUser(userId);
    };

    const handlePresence = (userId, patch) => {
      queryClient.setQueryData(chatKeys.list(), (previous) =>
        Array.isArray(previous) ? applyPresence(previous, userId, patch) : previous,
      );

      const current = useChatUiStore.getState().selectedChat;
      if (current?.users?.some((member) => member._id === userId)) {
        useChatUiStore.setState({
          selectedChat: applyPresence([current], userId, patch)[0],
        });
      }
    };

    const handleOnline = ({ userId }) => {
      setOnline(userId);
      handlePresence(userId, { isOnline: true });
    };

    const handleOffline = ({ userId, lastSeen }) => {
      setOffline(userId);
      handlePresence(userId, { isOnline: false, lastSeen });
    };

    socket.on("connect", handleConnect);
    socket.on("message:new", handleMessage);
    socket.on("userTyping", handleTyping);
    socket.on("userStopTyping", handleStopTyping);
    socket.on("userOnline", handleOnline);
    socket.on("userOffline", handleOffline);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("message:new", handleMessage);
      socket.off("userTyping", handleTyping);
      socket.off("userStopTyping", handleStopTyping);
      socket.off("userOnline", handleOnline);
      socket.off("userOffline", handleOffline);
      disconnectSocket();
      socketRef.current = null;
    };
  }, [authStatus, user?._id, addTypingUser, removeTypingUser, setOnline, setOffline, markAsRead]);

  // Join the selected chat's room so typing/presence events are scoped.
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !activeChatId) return undefined;

    const join = () => {
      socket.emit("chat:join", { chatId: activeChatId }, (response) => {
        if (response && response.ok === false) {
          toast.error("You no longer have access to this chat");
        }
      });
    };

    if (socket.connected) join();
    else socket.once("connect", join);

    return () => {
      socket.off("connect", join);
      socket.emit("chat:leave", { chatId: activeChatId });
      clearTyping();
    };
  }, [activeChatId, clearTyping]);

  return (
    <ChatContext.Provider
      value={{
        user,
        authStatus,
        setUser: (nextUser) => loginUser(nextUser, getAccessToken()),
        loginUser,
        logout,
        isDrawerOpen,
        setIsDrawerOpen,
        selectedChat,
        setSelectedChat,
        chats,
        messages,
        loadingMessages,
        hasMoreMessages,
        loadingOlderMessages,
        sendingMessage,
        typingUsers,
        onlineUsers,
        fetchChats,
        fetchMessages,
        fetchOlderMessages,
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
