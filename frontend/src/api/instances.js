import axios from "axios";

/**
 * The single HTTP client for the whole app.
 *
 * Session model:
 *   - the short-lived access token is kept **in memory** (never localStorage)
 *   - the refresh token lives in an httpOnly cookie owned by the API
 *   - a 401 automatically triggers one silent refresh and a retry
 *
 * Keeping the access token out of storage means an XSS bug cannot read it and
 * a stolen copy expires in minutes instead of days.
 */

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const baseURL = API_URL;

export const AUTH_EVENT = "inkwell:auth";

let accessToken = null;
let refreshPromise = null;

const api = axios.create({ baseURL, withCredentials: true });
const refreshClient = axios.create({ baseURL, withCredentials: true });

export const getAccessToken = () => accessToken;

export const setAccessToken = (token) => {
  accessToken = token || null;
};

export const notifyAuth = (type) => {
  window.dispatchEvent(new CustomEvent(AUTH_EVENT, { detail: { type } }));
};

/** Applies a login/refresh payload to the in-memory session. */
export const applySession = (data) => {
  setAccessToken(data?.accessToken);
  return data?.user ?? null;
};

/**
 * Refreshes the session at most once at a time. Concurrent callers share the
 * same request so token rotation cannot race against itself.
 */
export const refreshSession = async () => {
  if (!refreshPromise) {
    refreshPromise = refreshClient
      .post("/api/auth/refresh")
      .then(({ data }) => {
        setAccessToken(data.accessToken);
        return data;
      })
      .catch((error) => {
        setAccessToken(null);
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
};

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { config, response } = error;
    const isExpired =
      response?.status === 401 &&
      config &&
      !config.__retried &&
      !config.skipAuthRefresh &&
      !String(config.url || "").includes("/api/auth/");

    if (!isExpired) {
      return Promise.reject(error);
    }

    config.__retried = true;
    try {
      await refreshSession();
      config.headers = { ...config.headers, Authorization: `Bearer ${accessToken}` };
      return api(config);
    } catch {
      notifyAuth("logout");
      return Promise.reject(error);
    }
  },
);

export default api;
