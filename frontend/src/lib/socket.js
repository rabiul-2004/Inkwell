import { io } from "socket.io-client";
import { API_URL, getAccessToken, refreshSession } from "../api/instances";

/**
 * The app owns exactly one socket. Keeping it in a module (instead of creating
 * one per component) prevents duplicate listeners and duplicate deliveries.
 */
let socket = null;
let refreshing = false;

export const getSocket = () => socket;

/** Connects with the current access token, refreshing it once if rejected. */
export const connectSocket = () => {
  if (!socket) {
    socket = io(API_URL, {
      auth: { token: getAccessToken() },
      withCredentials: true,
      transports: ["websocket", "polling"],
      autoConnect: false,
    });

    socket.on("connect_error", async (error) => {
      if (refreshing || !String(error?.message || "").includes("unauthorized")) {
        return;
      }

      refreshing = true;
      try {
        const data = await refreshSession();
        socket.auth = { token: data.accessToken };
        socket.connect();
      } catch {
        socket.disconnect();
      } finally {
        refreshing = false;
      }
    });
  }

  socket.auth = { token: getAccessToken() };
  if (!socket.connected) socket.connect();
  return socket;
};

/** Detaches every listener and closes the connection. */
export const disconnectSocket = () => {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
};
