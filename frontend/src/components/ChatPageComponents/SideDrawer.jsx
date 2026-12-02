import { ChatState } from "../../Context/ChatProvider";
import { useState } from "react";
import { toast } from "react-toastify";
import api from "../../api/instances";

const SideDrawer = ({ onGroupClick }) => {
  const {
    isDrawerOpen,
    setIsDrawerOpen,
    accessChat,
    fetchChats,
    setSelectedChat,
  } = ChatState();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);

  const closeDrawer = () => setIsDrawerOpen(false);

  const handleSearch = async () => {
    const term = search.trim();
    if (!term) return;
    setLoading(true);
    try {
      const { data } = await api.get("/api/user/getuser", { params: { search: term } });
      setResults(Array.isArray(data) ? data : []);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to search users");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  const handleUserClick = async (u) => {
    const chat = await accessChat(u._id);
    if (!chat) return;

    await fetchChats();
    setSelectedChat(chat);
    closeDrawer();
    setSearch("");
    setResults([]);
  };

  return (
    <>
      {/* Overlay */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          onClick={closeDrawer}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed top-0 left-0 w-80 h-full bg-slate-800 border-r border-slate-700 shadow-2xl z-50 transition-transform duration-300
          ${isDrawerOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="p-5 flex justify-between items-center border-b border-slate-700">
          <h2 className="font-bold text-xl text-slate-100">Search Users</h2>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close search"
            className="text-2xl text-slate-400 transition-colors hover:text-slate-200"
          >
            ×
          </button>
        </div>

        {/* Search Input */}
        <div className="p-4 space-y-3">
          <div className="flex gap-2">
            <input
              className="input-field"
              placeholder="Search user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyPress}
            />
          </div>
          <button
            className="btn-primary w-full"
            onClick={handleSearch}
            disabled={loading}
          >
            {loading ? "Searching..." : "Search"}
          </button>
          <button
            className="btn-secondary w-full flex items-center justify-center gap-2"
            onClick={() => {
              closeDrawer();
              onGroupClick();
            }}
          >
            <span>👥</span>
            Create Group
          </button>
        </div>

        {/* Results */}
        <div className="p-4 space-y-2 overflow-y-auto max-h-full">
          {results.map((u) => (
            <button
              key={u._id}
              type="button"
              onClick={() => handleUserClick(u)}
              className="flex w-full items-center gap-3 rounded-xl border border-slate-700 p-3 text-left transition-colors hover:bg-slate-700/50"
            >
              <div className="relative shrink-0">
                <img
                  src={u.pic || "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg"}
                  alt=""
                  className="h-12 w-12 rounded-full ring-2 ring-slate-600"
                />
                {u.isOnline && (
                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-100 truncate">{u.name}</p>
                <p className="text-sm text-slate-400 truncate">
                  {u.isOnline ? (
                    <span className="text-green-400">Online</span>
                  ) : u.lastSeen ? (
                    `Last seen ${new Date(u.lastSeen).toLocaleDateString()}`
                  ) : (
                    u.email
                  )}
                </p>
              </div>
            </button>
          ))}
          {results.length === 0 && search && !loading && (
            <p className="text-center text-slate-400 py-4">No users found</p>
          )}
        </div>
      </div>
    </>
  );
};

export default SideDrawer;
