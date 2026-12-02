/** Central place for React Query keys so reads and invalidation stay in sync. */
export const chatKeys = {
  all: ["chats"],
  list: () => ["chats", "list"],
  messages: (chatId) => ["chats", chatId, "messages"],
};
