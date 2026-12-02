import { create } from "zustand";

/** UI-only chat state: selection, drawer, typing and presence. */
export const useChatUiStore = create((set) => ({
  selectedChat: null,
  isDrawerOpen: false,
  typingUsers: [],
  onlineUsers: new Set(),

  setSelectedChat: (chat) => set({ selectedChat: chat, typingUsers: [] }),
  setIsDrawerOpen: (open) => set({ isDrawerOpen: Boolean(open) }),

  addTypingUser: (userId) =>
    set((state) =>
      state.typingUsers.includes(userId) ? state : { typingUsers: [...state.typingUsers, userId] },
    ),
  removeTypingUser: (userId) =>
    set((state) => ({ typingUsers: state.typingUsers.filter((id) => id !== userId) })),
  clearTyping: () => set({ typingUsers: [] }),

  setOnline: (userId) => set((state) => ({ onlineUsers: new Set(state.onlineUsers).add(userId) })),
  setOffline: (userId) =>
    set((state) => {
      const next = new Set(state.onlineUsers);
      next.delete(userId);
      return { onlineUsers: next };
    }),

  reset: () =>
    set({
      selectedChat: null,
      isDrawerOpen: false,
      typingUsers: [],
      onlineUsers: new Set(),
    }),
}));
