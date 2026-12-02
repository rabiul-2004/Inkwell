import { create } from "zustand";
import { setAccessToken } from "../../api/instances";

/**
 * Session state is intentionally tiny: who is signed in and whether the
 * initial restore has finished. The tokens themselves live in the HTTP client
 * (in memory) and in an httpOnly cookie.
 */
export const useSessionStore = create((set) => ({
  user: null,
  status: "loading", // "loading" | "authenticated" | "guest"

  setSession: (user, accessToken) => {
    if (accessToken) setAccessToken(accessToken);
    set({ user: user || null, status: user ? "authenticated" : "guest" });
  },

  clearSession: () => {
    setAccessToken(null);
    set({ user: null, status: "guest" });
  },
}));
