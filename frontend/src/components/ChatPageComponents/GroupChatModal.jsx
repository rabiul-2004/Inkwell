import { useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { toast } from "react-toastify";
import api from "../../api/instances";
import { FaTimes } from "react-icons/fa";

const GroupChatModal = ({ isOpen, onClose }) => {
  const { user, fetchChats, setSelectedChat } = ChatState();
  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  if (!isOpen) return null;

  const handleSearch = async () => {
    if (!search.trim()) return;
    setSearchLoading(true);
    try {
      const { data } = await api.get(`/api/user/getuser?search=${search}`);
      setResults(data.filter((u) => u._id !== user._id));
    } catch (_error) {
      toast.error("Failed to search users");
    } finally {
      setSearchLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSearch();
    }
  };

  const toggleUser = (u) => {
    setSelectedUsers((prev) =>
      prev.find((x) => x._id === u._id)
        ? prev.filter((x) => x._id !== u._id)
        : [...prev, u]
    );
  };

  const handleCreate = async () => {
    if (!groupName.trim()) return toast.error("Group name is required");
    if (selectedUsers.length < 2) return toast.error("Select at least 2 users");

    setLoading(true);
    try {
      const { data } = await api.post("/api/chat/creategroupchat", {
        chatName: groupName.trim(),
        groupMembers: JSON.stringify(selectedUsers.map((u) => u._id)),
      });
      await fetchChats();
      setSelectedChat(data);
      onClose();
      setGroupName("");
      setSearch("");
      setResults([]);
      setSelectedUsers([]);
    } catch (_error) {
      toast.error("Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-700">
          <h2 className="font-bold text-xl text-slate-100">Create Group Chat</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 transition-colors">
            <FaTimes />
          </button>
        </div>

        {/* Group Name */}
        <div className="p-5 border-b border-slate-700">
          <label className="block text-sm font-medium mb-2 text-slate-300">Group Name</label>
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Enter group name..."
            className="input-field"
          />
        </div>

        {/* User Search */}
        <div className="p-5 border-b border-slate-700 flex-1 overflow-hidden flex flex-col">
          <label className="block text-sm font-medium mb-2 text-slate-300">Add Members</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Search users..."
              className="input-field"
            />
            <button
              onClick={handleSearch}
              disabled={searchLoading}
              className="btn-primary px-4"
            >
              {searchLoading ? "..." : "Add"}
            </button>
          </div>

          {/* Selected users chips */}
          {selectedUsers.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {selectedUsers.map((u) => (
                <span
                  key={u._id}
                  className="bg-primary/20 text-primary border border-primary/30 px-3 py-1.5 rounded-full text-sm flex items-center gap-2"
                >
                  {u.name}
                  <button
                    onClick={() => toggleUser(u)}
                    className="text-primary hover:text-primary-light transition-colors"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Search results */}
          <div className="mt-3 space-y-2 overflow-y-auto max-h-48">
            {results.map((u) => (
              <div
                key={u._id}
                onClick={() => toggleUser(u)}
                className={`p-3 border rounded-xl cursor-pointer flex items-center gap-3 transition-colors ${
                  selectedUsers.find((x) => x._id === u._id)
                    ? "bg-primary/10 border-primary/30"
                    : "border-slate-700 hover:bg-slate-700/50"
                }`}
              >
                <div className="relative">
                  <img
                    src={u.pic}
                    alt="avatar"
                    className="w-10 h-10 rounded-xl ring-2 ring-slate-600"
                  />
                  {u.isOnline && (
                    <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm text-slate-100 truncate">{u.name}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {u.isOnline ? (
                      <span className="text-green-400">Online</span>
                    ) : u.lastSeen ? (
                      `Last seen ${new Date(u.lastSeen).toLocaleDateString()}`
                    ) : (
                      u.email
                    )}
                  </p>
                </div>
                {selectedUsers.find((x) => x._id === u._id) && (
                  <span className="text-primary text-lg">✓</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 flex justify-end gap-3 border-t border-slate-700">
          <button
            onClick={onClose}
            className="btn-secondary"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={loading || selectedUsers.length < 2 || !groupName.trim()}
            className="btn-primary"
          >
            {loading ? "Creating..." : "Create Group"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupChatModal;
