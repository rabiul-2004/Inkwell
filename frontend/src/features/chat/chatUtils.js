/** Pure helpers used by the chat cache. Kept separate so they are easy to test. */

/** Returns a copy of `list` with `chatId` moved to the front and updated. */
export const bumpChat = (list, chatId, latestMessage) => {
  const index = list.findIndex((chat) => chat._id === chatId);
  if (index === -1) return list;

  const next = [...list];
  next[index] = {
    ...next[index],
    latestMessage,
    updatedAt: latestMessage?.createdAt || next[index].updatedAt,
  };

  const [chat] = next.splice(index, 1);
  return [chat, ...next];
};

/** Adds a message once, ignoring duplicates delivered by both REST and socket. */
export const appendMessage = (messages, message) => {
  if (!message?._id) return messages;
  if (messages.some((candidate) => candidate._id === message._id)) return messages;
  return [...messages, message];
};

/** Increments the signed-in user's unread counter on one chat. */
export const incrementUnread = (chat, userId) => {
  if (!userId) return chat;
  return {
    ...chat,
    unreadCount: {
      ...(chat.unreadCount || {}),
      [userId]: (chat.unreadCount?.[userId] || 0) + 1,
    },
  };
};

/** Marks a user's unread counter as zero without mutating the previous object. */
export const clearUnread = (chat, userId) => {
  if (!userId) return chat;
  return {
    ...chat,
    unreadCount: { ...(chat.unreadCount || {}), [userId]: 0 },
  };
};

/** Applies a presence change to every member list that contains the user. */
export const applyPresence = (chats, userId, patch) =>
  chats.map((chat) => ({
    ...chat,
    users: chat.users?.map((member) => (member._id === userId ? { ...member, ...patch } : member)),
  }));
