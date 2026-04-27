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
    return other ? other.pic : "";
  };

  const getUnreadCount = (chat) => {
    if (!user?._id || !chat.unreadCount) return 0;
    if (typeof chat.unreadCount.get === "function") {
      return chat.unreadCount.get(user._id) || 0;
    }
    return chat.unreadCount[user._id] || 0;
  };

  const handleChatClick = async (chat) => {
    setSelectedChat(chat);
    setMessages([]);
    await markAsRead(chat._id);
  };

  return (
    <div className="w-1/3 bg-white rounded-lg shadow flex flex-col">
      <div className="p-4 border-b font-bold text-lg">My Chats</div>
      <div className="flex-1 overflow-y-auto">
        {chats.map((chat) => {
          const unread = getUnreadCount(chat);
          return (
            <div
              key={chat._id}
              onClick={() => handleChatClick(chat)}
              className={`p-3 border-b cursor-pointer hover:bg-gray-50 ${
                selectedChat?._id === chat._id ? "bg-blue-50" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                {chat.isGroupChat ? (
                  <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
                    {chat.chatName[0].toUpperCase()}
                  </div>
                ) : (
                  <img
                    src={getChatPic(chat)}
                    alt="avatar"
                    className="w-10 h-10 rounded-full"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="font-medium truncate">{getChatName(chat)}</p>
                    {unread > 0 && (
                      <span className="bg-red-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                  {chat.latestMessage && (
                    <p className="text-sm text-gray-500 truncate">
                      {chat.latestMessage.content}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {chats.length === 0 && (
          <p className="p-4 text-center text-gray-500">No chats yet</p>
        )}
      </div>
    </div>
  );
};

export default MyChats;
