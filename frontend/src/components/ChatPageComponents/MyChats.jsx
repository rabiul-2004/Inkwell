import { useEffect } from "react";
import { ChatState } from "../../Context/ChatProvider";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

const MyChats = () => {
  const { user, chats, fetchChats, selectedChat, setSelectedChat, markAsRead } =
    ChatState();

  useEffect(() => {
    fetchChats();
  }, [fetchChats]);

  const getOtherUser = (chat) =>
    chat.isGroupChat ? null : chat.users?.find((member) => member._id !== user._id);

  const getChatName = (chat) => {
    if (chat.isGroupChat) return chat.chatName;
    return getOtherUser(chat)?.name || "Unknown";
  };

  const getUnreadCount = (chat) =>
    user?._id ? chat.unreadCount?.[user._id] || 0 : 0;

  const handleChatClick = (chat) => {
    setSelectedChat(chat);
    if (getUnreadCount(chat) > 0) markAsRead(chat._id);
  };

  return (
    <div className="flex w-1/3 flex-col rounded-xl border-r border-slate-700 bg-slate-800/50">
      <div className="border-b border-slate-700 p-4">
        <h2 className="text-lg font-bold text-slate-100">My Chats</h2>
      </div>
      <div className="flex-1 overflow-y-auto">
        {chats.map((chat) => {
          const otherUser = getOtherUser(chat);
          const unread = getUnreadCount(chat);
          const online = Boolean(otherUser?.isOnline);

          return (
            <button
              key={chat._id}
              type="button"
              onClick={() => handleChatClick(chat)}
              aria-current={selectedChat?._id === chat._id ? "true" : undefined}
              className={`w-full border-b border-slate-700/50 p-3 text-left transition-colors hover:bg-slate-700/50 ${
                selectedChat?._id === chat._id ? "bg-slate-700/70" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                {chat.isGroupChat ? (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-primary-hover text-lg font-bold text-white shadow-lg">
                    {chat.chatName?.[0]?.toUpperCase() || "G"}
                  </div>
                ) : (
                  <div className="relative shrink-0">
                    <img
                      src={otherUser?.pic || DEFAULT_AVATAR}
                      alt=""
                      className="h-12 w-12 rounded-xl ring-2 ring-slate-600"
                    />
                    {online && (
                      <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 rounded-full border-2 border-slate-800 bg-green-500 shadow-lg" />
                    )}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate font-medium text-slate-100">{getChatName(chat)}</p>
                    {unread > 0 && (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-lg shadow-primary/30">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                  {chat.latestMessage && (
                    <p className="truncate text-sm text-slate-400">
                      {chat.latestMessage.sender?.name
                        ? `${chat.latestMessage.sender.name}: `
                        : ""}
                      {chat.latestMessage.content}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
        {chats.length === 0 && (
          <p className="p-4 text-center text-slate-400">
            No chats yet — search for someone to start one.
          </p>
        )}
      </div>
    </div>
  );
};

export default MyChats;
