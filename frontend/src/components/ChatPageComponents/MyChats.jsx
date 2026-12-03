import { FaPenNib } from "react-icons/fa";
import { ChatState } from "../../Context/ChatProvider";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

const formatChatTime = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  if (date.getFullYear() === now.getFullYear()) {
    return date.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  return date.toLocaleDateString([], { year: "numeric", month: "short", day: "numeric" });
};

const MyChats = () => {
  const { user, chats, selectedChat, setSelectedChat, markAsRead, setIsDrawerOpen } = ChatState();

  const getOtherUser = (chat) =>
    chat.isGroupChat ? null : chat.users?.find((member) => member._id !== user._id);

  const getChatName = (chat) => {
    if (chat.isGroupChat) return chat.chatName;
    return getOtherUser(chat)?.name || "Unknown";
  };

  const getUnreadCount = (chat) => (user?._id ? chat.unreadCount?.[user._id] || 0 : 0);

  const handleChatClick = (chat) => {
    setSelectedChat(chat);
    if (getUnreadCount(chat) > 0) markAsRead(chat._id);
  };

  return (
    <section
      aria-label="Your conversations"
      className="surface-card flex h-full flex-col overflow-hidden rounded-2xl"
    >
      <header className="flex items-center justify-between border-b border-slate-700 px-4 py-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">
            Inbox
          </p>
          <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-100">
            Conversations
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          aria-label="Start a new conversation"
          className="btn-secondary h-10 w-10 rounded-full p-0"
        >
          <FaPenNib aria-hidden="true" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        {chats.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <span className="font-display flex h-14 w-14 items-center justify-center rounded-full border border-slate-700 bg-slate-900/40 text-2xl text-primary">
              ✎
            </span>
            <p className="font-display mt-4 text-xl text-slate-100">A blank page</p>
            <p className="mt-2 max-w-[16rem] text-sm leading-relaxed text-slate-400">
              Find someone in the directory and start with a hello.
            </p>
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="btn-primary mt-5 text-sm"
            >
              Start a conversation
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-700">
            {chats.map((chat) => {
              const otherUser = getOtherUser(chat);
              const unread = getUnreadCount(chat);
              const isActive = selectedChat?._id === chat._id;
              const isOnline = Boolean(otherUser?.isOnline);

              return (
                <li key={chat._id}>
                  <button
                    type="button"
                    onClick={() => handleChatClick(chat)}
                    aria-current={isActive ? "true" : undefined}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors duration-150 hover:bg-slate-700/60 ${
                      isActive ? "chat-row-active" : ""
                    }`}
                  >
                    {chat.isGroupChat ? (
                      <span
                        className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-700 bg-slate-700 text-lg font-semibold text-slate-100"
                        aria-hidden="true"
                      >
                        {chat.chatName?.[0]?.toUpperCase() || "G"}
                      </span>
                    ) : (
                      <span className="relative shrink-0">
                        <img
                          src={otherUser?.pic || DEFAULT_AVATAR}
                          alt=""
                          className="h-11 w-11 rounded-2xl border border-slate-700 object-cover"
                        />
                        {isOnline && (
                          <span
                            className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-800 bg-emerald-500"
                            aria-label="Online"
                          />
                        )}
                      </span>
                    )}

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold text-slate-100">
                          {getChatName(chat)}
                        </span>
                        <span className="shrink-0 text-[10px] uppercase tracking-wide text-slate-400">
                          {formatChatTime(chat.latestMessage?.createdAt || chat.updatedAt)}
                        </span>
                      </span>

                      <span className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-sm text-slate-400">
                          {chat.latestMessage
                            ? `${
                                chat.latestMessage.sender?._id === user._id
                                  ? "You: "
                                  : chat.isGroupChat && chat.latestMessage.sender?.name
                                    ? `${chat.latestMessage.sender.name}: `
                                    : ""
                              }${chat.latestMessage.content}`
                            : chat.isGroupChat
                              ? "Group created"
                              : "Say hello"}
                        </span>
                        {unread > 0 && (
                          <span
                            className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white"
                            aria-label={`${unread} unread messages`}
                          >
                            {unread > 99 ? "99+" : unread}
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
};

export default MyChats;
