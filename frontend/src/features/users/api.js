import api from "../../api/instances";

/** User directory endpoints. Search is server-side and regex-escaped. */
export const userApi = {
  search: (search) =>
    api
      .get("/api/user/getuser", { params: { search } })
      .then(({ data }) => (Array.isArray(data) ? data : [])),

  uploadAvatar: (file) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post("/api/upload/avatar", formData).then(({ data }) => data.url);
  },
};
