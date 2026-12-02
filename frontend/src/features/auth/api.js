import api from "../../api/instances";

/**
 * Every auth endpoint lives here so UI components never hard-code URLs.
 * Each helper returns the response body, not the axios envelope.
 */
export const authApi = {
  signup: (payload) => api.post("/api/auth/signup", payload).then(({ data }) => data),
  verifySignup: (payload) => api.post("/api/auth/signup/verify", payload).then(({ data }) => data),
  login: (payload) => api.post("/api/auth/login", payload).then(({ data }) => data),
  logout: () => api.post("/api/auth/logout").then(({ data }) => data),
  forgotPassword: (payload) =>
    api.post("/api/auth/forgot-password", payload).then(({ data }) => data),
  verifyResetCode: (payload) =>
    api.post("/api/auth/reset-password/verify", payload).then(({ data }) => data),
  resetPassword: (payload) =>
    api.post("/api/auth/reset-password", payload).then(({ data }) => data),
};
