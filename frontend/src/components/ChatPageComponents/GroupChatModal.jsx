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
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-lg shadow-lg w-96 max-h-[80vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="font-bold text-lg">Create Group Chat</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <FaTimes />
          </button>
        </div>

        {/* Group Name */}
        <div className="p-4 border-b">
          <label className="block text-sm font-medium mb-1">Group Name</label>
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="Enter group name..."
            className="w-full p-2 border rounded"
          />
        </div>

        {/* User Search */}
        <div className="p-4 border-b">
          <label className="block text-sm font-medium mb-1">Add Members</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Search users..."
              className="flex-1 p-2 border rounded"
            />
            <button
              onClick={handleSearch}
              disabled={searchLoading}
              className="bg-blue-500 text-white px-3 py-2 rounded disabled:opacity-50"
            >
              {searchLoading ? "..." : "Add"}
            </button>
          </div>

          {/* Selected users chips */}
          {selectedUsers.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2">
              {selectedUsers.map((u) => (
                <span
                  key={u._id}
                  className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-sm flex items-center gap-1"
                >
                  {u.name}
                  <button
                    onClick={() => toggleUser(u)}
                    className="text-blue-500 hover:text-blue-700"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Search results */}
          <div className="mt-2 space-y-1 max-h-40 overflow-y-auto">
            {results.map((u) => (
              <div
                key={u._id}
                onClick={() => toggleUser(u)}
                className={`p-2 border rounded cursor-pointer flex items-center gap-2 ${
                  selectedUsers.find((x) => x._id === u._id)
                    ? "bg-blue-50 border-blue-300"
                    : "hover:bg-gray-50"
                }`}
              >
                <img
                  src={u.pic}
                  alt="avatar"
                  className="w-8 h-8 rounded-full"
                />
                <div>
                  <p className="font-medium text-sm">{u.name}</p>
                  <p className="text-xs text-gray-500">{u.email}</p>
                </div>
                {selectedUsers.find((x) => x._id === u._id) && (
                  <span className="ml-auto text-blue-500 text-sm">✓</span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={handleCreate}
            disabled={loading || selectedUsers.length < 2 || !groupName.trim()}
            className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create Group"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GroupChatModal;
