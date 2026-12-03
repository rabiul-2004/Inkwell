import api from "../../api/instances";

/** Chat and message endpoints, grouped by the feature they belong to. */
export const chatApi = {
  list: () => api.get("/api/chat/fetchallchats").then(({ data }) => data),

  messages: (chatId, before) =>
    api
      .get(`/api/message/${chatId}`, { params: before ? { before } : undefined })
      .then(({ data }) => data),

  send: (payload) => api.post("/api/message/sendmessage", payload).then(({ data }) => data),

  access: (userId) => api.post("/api/chat/accesschat", { userId }).then(({ data }) => data),

  markAsRead: (chatId) => api.put("/api/chat/markasread", { chatId }).then(({ data }) => data),

  rename: (chatId, chatName) =>
    api.put("/api/chat/renamegroupchat", { chatId, chatName }).then(({ data }) => data),

  removeMember: (chatId, userId) =>
    api.put("/api/chat/removefromgroup", { chatId, userId }).then(({ data }) => data),

  createGroup: (chatName, groupMembers) =>
    api.post("/api/chat/creategroupchat", { chatName, groupMembers }).then(({ data }) => data),
};
