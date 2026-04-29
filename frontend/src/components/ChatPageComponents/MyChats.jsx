import { useEffect } from "react";
import { ChatState } from "../../Context/ChatProvider";

const MyChats = () => {
  const {
    user,
    chats,
    fetchChats,
    selectedChat,
    setSelectedChat,
    markAsRead,
    setMessages,
  } = ChatState();

  useEffect(() => {
    if (user) fetchChats();
  }, [user, fetchChats]);

  const getOtherUser = (chat) => {
    if (!chat.isGroupChat) {
      return chat.users.find((u) => u._id !== user._id);
    }
    return null;
  };

  const getChatName = (chat) => {
    if (chat.isGroupChat) return chat.chatName;
    const other = getOtherUser(chat);
    return other ? other.name : "Unknown";
  };

  const getChatPic = (chat) => {
    if (chat.isGroupChat) return null;
    const other = getOtherUser(chat);
    return other?.pic || "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";
  };

  const getUnreadCount = (chat) => {
    if (!user?._id || !chat.unreadCount) return 0;
    const userIdStr = user._id.toString();
    return chat.unreadCount[userIdStr] || 0;
  };

  const isUserOnline = (chat) => {
    if (chat.isGroupChat) return false;
    const other = getOtherUser(chat);
    return other?.isOnline || false;
  };

  const handleChatClick = async (chat) => {
    setSelectedChat(chat);
    setMessages([]);
    await markAsRead(chat._id);
  };

  return (
    <div className="w-1/3 bg-slate-800/50 border-r border-slate-700 rounded-xl flex flex-col">
      <div className="p-4 border-b border-slate-700">
        <h2 className="font-bold text-lg text-slate-100">My Chats</h2>
      </div>
      <div className="flex-1 overflow-y-auto">
        {chats.map((chat) => {
          const unread = getUnreadCount(chat);
          const online = isUserOnline(chat);
          return (
            <div
              key={chat._id}
              onClick={() => handleChatClick(chat)}
              className={`p-3 border-b border-slate-700/50 cursor-pointer hover:bg-slate-700/50 transition-colors ${
                selectedChat?._id === chat._id ? "bg-slate-700/70" : ""
              }`}
            >
              <div className="flex items-center gap-3">
                {chat.isGroupChat ? (
                  <div className="w-12 h-12 rounded-xl bg-linear-to-br from-primary to-primary-hover flex items-center justify-center text-white font-bold text-lg shadow-lg">
                    {chat.chatName[0].toUpperCase()}
                  </div>
                ) : (
                  <div className="relative">
                    <img
                      src={getChatPic(chat)}
                      alt="avatar"
                      className="w-12 h-12 rounded-xl ring-2 ring-slate-600"
                    />
                    {online && (
                      <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
                    )}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-slate-100 truncate">{getChatName(chat)}</p>
                    {unread > 0 && (
                      <span className="bg-primary text-white text-xs font-bold rounded-full w-6 h-6 flex items-center justify-center shadow-lg shadow-primary/30">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                  {chat.latestMessage && (
                    <p className="text-sm text-slate-400 truncate">
                      {chat.latestMessage.content}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {chats.length === 0 && (
          <p className="p-4 text-center text-slate-400">No chats yet</p>
        )}
      </div>
    </div>
  );
};

export default MyChats;
