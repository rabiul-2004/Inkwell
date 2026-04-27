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
          className="fixed inset-0 bg-black/40 z-40"
          onClick={closeDrawer}
        />
      )}

      {/* Drawer */}
      <div
        className={`fixed top-0 left-0 w-72 h-full bg-white shadow-lg z-50 transition-transform duration-300
          ${isDrawerOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="p-4 flex justify-between items-center border-b">
          <h2 className="font-bold text-lg">Search Users</h2>
          <button onClick={closeDrawer} className="text-xl font-bold">
            ×
          </button>
        </div>

        {/* Search Input */}
        <div className="p-3">
          <div className="flex gap-2">
            <input
              className="flex-1 p-2 border rounded"
              placeholder="Search user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyPress}
            />
          </div>
          <button
            className="w-full mt-2 bg-blue-500 text-white p-2 rounded disabled:opacity-50"
            onClick={handleSearch}
            disabled={loading}
          >
            {loading ? "Searching..." : "Search"}
          </button>
          <button
            className="w-full mt-2 bg-green-500 text-white p-2 rounded"
            onClick={() => {
              closeDrawer();
              onGroupClick();
            }}
          >
            Create Group
          </button>
        </div>

        {/* Results */}
        <div className="p-3 space-y-2 overflow-y-auto max-h-full">
          {results.map((u) => (
            <div
              key={u._id}
              onClick={() => handleUserClick(u)}
              className="p-2 border rounded hover:bg-gray-100 cursor-pointer flex items-center gap-2"
            >
              <img
                src={u.pic}
                alt="avatar"
                className="w-10 h-10 rounded-full"
              />
              <div>
                <p className="font-medium">{u.name}</p>
                <p className="text-sm text-gray-500">{u.email}</p>
              </div>
            </div>
          ))}
          {results.length === 0 && search && !loading && (
            <p className="text-center text-gray-500">No users found</p>
          )}
        </div>
      </div>
    </>
  );
};

export default SideDrawer;
