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
    if (!search.trim()) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/user/getuser?search=${search}`);
      setResults(data);
    } catch (error) {
      toast.error("Failed to search users");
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
    try {
      const chat = await accessChat(u._id);
      if (chat) {
        await fetchChats();
        setSelectedChat(chat);
        closeDrawer();
        setSearch("");
        setResults([]);
      }
    } catch (error) {
      toast.error("Failed to start chat");
    }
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
          <button onClick={closeDrawer} className="text-2xl text-slate-400 hover:text-slate-200 transition-colors">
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
            <div
              key={u._id}
              onClick={() => handleUserClick(u)}
              className="p-3 border border-slate-700 rounded-xl hover:bg-slate-700/50 cursor-pointer flex items-center gap-3 transition-colors"
            >
              <div className="relative">
                <img
                  src={u.pic}
                  alt="avatar"
                  className="w-12 h-12 rounded-full ring-2 ring-slate-600"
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
            </div>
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
