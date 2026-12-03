import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { FaArrowLeft, FaEllipsisV, FaPaperPlane, FaPenNib } from "react-icons/fa";
import { toast } from "react-toastify";
import { ChatState } from "../../Context/ChatProvider";
import { chatApi } from "../../features/chat/api";
import { DEFAULT_AVATAR } from "../../lib/avatar";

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
    hasMoreMessages,
    loadingOlderMessages,
    sendingMessage,
    typingUsers,
    fetchOlderMessages,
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
  const logRef = useRef(null);
  const atBottomRef = useRef(true);
  const prependSnapshotRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const menuRef = useRef(null);

  const loadOlder = useCallback(() => {
    if (!hasMoreMessages || loadingOlderMessages) return;
    const element = logRef.current;
    prependSnapshotRef.current = element
      ? { height: element.scrollHeight, top: element.scrollTop }
      : { height: 0, top: 0 };
    fetchOlderMessages();
  }, [hasMoreMessages, loadingOlderMessages, fetchOlderMessages]);

  const handleScroll = () => {
    const element = logRef.current;
    if (!element) return;
    const distanceFromBottom =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    atBottomRef.current = distanceFromBottom < 60;
    // Loading a page can re-trigger this handler; the loading guard prevents a
    // runaway fetch while still letting the reader keep going upward.
    if (element.scrollTop < 80) loadOlder();
  };

  // Preserve the reader's place when older messages are prepended, otherwise
  // keep the newest message in view only when they were already at the bottom.
  useLayoutEffect(() => {
    const element = logRef.current;
    if (!element) return;

    const snapshot = prependSnapshotRef.current;
    if (snapshot) {
      prependSnapshotRef.current = null;
      element.scrollTop = element.scrollHeight - snapshot.height + snapshot.top;
      return;
    }
    if (atBottomRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  useEffect(() => {
    return () => clearTimeout(typingTimeoutRef.current);
  }, []);

  // A fresh conversation starts at the bottom with an empty composer.
  useEffect(() => {
    atBottomRef.current = true;
    prependSnapshotRef.current = null;
    setNewMessage("");
  }, [selectedChat?._id]);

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

    const sent = await sendMessage(
      selectedChat._id,
      content,
      crypto.randomUUID?.() || `${Date.now()}`,
    );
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
      const chat = await chatApi.rename(selectedChat._id, newGroupName.trim());
      setSelectedChat(chat);
      setShowRename(false);
      setNewGroupName("");
      await fetchChats();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to rename group");
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await chatApi.removeMember(selectedChat._id, user._id);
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
      <div className="surface-card flex h-full flex-1 flex-col items-center justify-center rounded-2xl px-6 text-center">
        <span className="font-display flex h-16 w-16 items-center justify-center rounded-full border border-slate-700 bg-slate-900/40 text-3xl text-primary">
          ✉
        </span>
        <p className="font-display mt-5 text-3xl tracking-tight text-slate-100">
          Pick a conversation
        </p>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
          Choose a room on the left, or start a new one. Your messages stay in sync across tabs and
          devices.
        </p>
        <p className="mt-6 hidden items-center gap-2 text-xs text-slate-500 md:flex">
          <FaPenNib aria-hidden="true" />
          Tip: press Enter to send, Shift + Enter is reserved for long thoughts.
        </p>
      </div>
    );
  }

  const otherUser = selectedChat.isGroupChat
    ? null
    : selectedChat.users?.find((member) => member._id !== user._id);

  const chatName = selectedChat.isGroupChat ? selectedChat.chatName : otherUser?.name || "Unknown";
  const isAdmin = selectedChat.groupAdmin?._id === user._id;

  return (
    <section
      aria-label={`Conversation with ${chatName}`}
      className="surface-card flex h-full flex-1 flex-col overflow-hidden rounded-2xl"
    >
      <header className="flex items-center justify-between gap-3 border-b border-slate-700 px-3 py-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedChat(null)}
            aria-label="Back to conversations"
            className="btn-ghost h-9 w-9 shrink-0 rounded-full p-0 md:hidden"
          >
            <FaArrowLeft aria-hidden="true" />
          </button>

          {selectedChat.isGroupChat ? (
            <span className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-primary to-primary-hover text-base font-semibold text-white">
              {chatName?.[0]?.toUpperCase() || "G"}
            </span>
          ) : (
            <span className="relative shrink-0">
              <img
                src={otherUser?.pic || DEFAULT_AVATAR}
                alt=""
                className="h-10 w-10 rounded-2xl border border-slate-700 object-cover"
              />
              {otherUser?.isOnline && (
                <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-800 bg-emerald-500" />
              )}
            </span>
          )}

          <div className="min-w-0">
            <h2 className="font-display truncate text-xl font-semibold leading-tight text-slate-100">
              {chatName}
            </h2>
            <p className="truncate text-xs text-slate-400">
              {selectedChat.isGroupChat ? (
                `${selectedChat.users?.length || 0} members`
              ) : otherUser?.isOnline ? (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  Online now
                </span>
              ) : otherUser?.lastSeen ? (
                `Last seen ${formatLastSeen(otherUser.lastSeen)}`
              ) : (
                "Offline"
              )}
            </p>
          </div>
        </div>

        {selectedChat.isGroupChat && (
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowGroupMenu((previous) => !previous)}
              aria-label="Group options"
              aria-haspopup="menu"
              aria-expanded={showGroupMenu}
              className="btn-ghost h-9 w-9 rounded-full p-0"
            >
              <FaEllipsisV aria-hidden="true" />
            </button>
            {showGroupMenu && (
              <div
                role="menu"
                className="animate-rise absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-800 shadow-2xl"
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
                    Rename group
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
                  {isAdmin ? "Transfer ownership first" : "Leave group"}
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      <div
        ref={logRef}
        onScroll={handleScroll}
        role="log"
        aria-label="Messages"
        aria-live="polite"
        className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5"
      >
        {hasMoreMessages && (
          <div className="flex justify-center pb-1">
            <button
              type="button"
              onClick={loadOlder}
              disabled={loadingOlderMessages}
              className="btn-secondary text-xs"
            >
              {loadingOlderMessages ? "Loading older messages…" : "Load older messages"}
            </button>
          </div>
        )}

        {loadingMessages ? (
          <div className="space-y-3" aria-label="Loading messages">
            {[0, 1, 2].map((row) => (
              <div key={row} className={`flex ${row % 2 ? "justify-end" : "justify-start"}`}>
                <div className="h-12 w-2/3 max-w-xs animate-pulse rounded-2xl bg-slate-700/60" />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="font-display text-2xl text-slate-100">The first page</p>
            <p className="mt-1 max-w-xs text-sm text-slate-400">
              No messages here yet. Say hello and start the story.
            </p>
          </div>
        ) : (
          messages.map((message, index) => {
            const senderId = message.sender?._id || message.sender;
            const isMe = senderId === user._id;
            const showDateSeparator =
              index === 0 || !sameDay(message.createdAt, messages[index - 1].createdAt);

            return (
              <div key={message._id || `${message.createdAt}-${index}`}>
                {showDateSeparator && (
                  <div className="my-4 flex items-center gap-3" aria-hidden="true">
                    <span className="h-px flex-1 bg-slate-700" />
                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                      {formatDateLabel(message.createdAt)}
                    </span>
                    <span className="h-px flex-1 bg-slate-700" />
                  </div>
                )}
                <div className={`flex items-end gap-2 ${isMe ? "justify-end" : "justify-start"}`}>
                  {!isMe && (
                    <img
                      src={message.sender?.pic || DEFAULT_AVATAR}
                      alt=""
                      className="mb-0.5 h-7 w-7 shrink-0 rounded-full border border-slate-700 object-cover"
                    />
                  )}
                  <div
                    className={`animate-rise max-w-[78%] rounded-2xl px-3.5 py-2.5 sm:max-w-md ${
                      isMe ? "bubble-out" : "bubble-in"
                    }`}
                  >
                    {!isMe && message.sender?.name && (
                      <p className="mb-1 text-[11px] font-semibold text-primary">
                        {message.sender.name}
                      </p>
                    )}
                    <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                      {message.content}
                    </p>
                    <p className={`mt-1 text-[10px] ${isMe ? "text-white/70" : "text-slate-400"}`}>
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
          <div className="flex items-center gap-2 text-xs text-slate-400" aria-live="polite">
            <span className="flex gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:0ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:120ms]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:240ms]" />
            </span>
            {typingUsers.length === 1 ? "Someone is typing…" : "Several people are typing…"}
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-slate-700 p-2.5 sm:p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-slate-700 bg-slate-900/40 p-1.5 focus-within:border-accent">
          <input
            type="text"
            value={newMessage}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${chatName}…`}
            aria-label="Message"
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[15px] text-slate-100 placeholder:text-slate-500 focus:outline-none"
            disabled={sendingMessage}
            maxLength={2000}
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!newMessage.trim() || sendingMessage}
            aria-label="Send message"
            className="btn-primary h-10 w-10 shrink-0 rounded-full p-0"
          >
            <FaPaperPlane aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 hidden px-2 text-[10px] uppercase tracking-wide text-slate-500 sm:block">
          Enter to send · Shift + Enter for a new line
        </p>
      </div>

      {showRename && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowRename(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Rename group"
            className="modal-content p-6"
          >
            <h3 className="font-display mb-1 text-2xl text-slate-100">Rename group</h3>
            <p className="mb-4 text-sm text-slate-400">Give this room a name people remember.</p>
            <input
              type="text"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
              className="input-field mb-4"
              maxLength={80}
              aria-label="New group name"
              autoFocus
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowRename(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="button" onClick={handleRename} className="btn-primary">
                Save name
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default ChatBox;
