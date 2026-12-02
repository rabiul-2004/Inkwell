import { useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { toast } from "react-toastify";
import api from "../../api/instances";
import Modal from "../ui/Modal";
import Input from "../ui/Input";
import Button from "../ui/Button";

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
    const term = search.trim();
    if (!term) return;
    setSearchLoading(true);
    try {
      const { data } = await api.get("/api/user/getuser", { params: { search: term } });
      setResults(
        (Array.isArray(data) ? data : []).filter((candidate) => candidate._id !== user._id),
      );
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to search users");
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
        groupMembers: selectedUsers.map((member) => member._id),
      });
      await fetchChats();
      setSelectedChat(data);
      onClose();
      setGroupName("");
      setSearch("");
      setResults([]);
      setSelectedUsers([]);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Group Chat" size="lg">
      {/* Group Name */}
      <div className="mb-5">
        <label className="block text-sm font-medium mb-2 text-slate-300">
          Group Name
        </label>
        <Input
          type="text"
          value={groupName}
          onChange={(e) => setGroupName(e.target.value)}
          placeholder="Enter group name..."
        />
      </div>

      {/* User Search */}
      <div className="mb-5">
        <label className="block text-sm font-medium mb-2 text-slate-300">
          Add Members
        </label>
        <div className="flex gap-2">
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Search users..."
            className="flex-1"
          />
          <Button
            onClick={handleSearch}
            disabled={searchLoading}
            loading={searchLoading}
          >
            Add
          </Button>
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
            <button
              key={u._id}
              type="button"
              onClick={() => toggleUser(u)}
              aria-pressed={Boolean(selectedUsers.find((x) => x._id === u._id))}
              className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors ${
                selectedUsers.find((x) => x._id === u._id)
                  ? "border-primary/30 bg-primary/10"
                  : "border-slate-700 hover:bg-slate-700/50"
              }`}
            >
              <div className="relative shrink-0">
                <img
                  src={
                    u.pic ||
                    "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg"
                  }
                  alt=""
                  className="h-10 w-10 rounded-xl ring-2 ring-slate-600"
                />
                {u.isOnline && (
                  <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm text-slate-100 truncate">
                  {u.name}
                </p>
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
                <span className="text-primary text-lg" aria-hidden="true">✓</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="flex justify-end gap-3 pt-5 border-t border-slate-700">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={handleCreate}
          disabled={loading || selectedUsers.length < 2 || !groupName.trim()}
          loading={loading}
        >
          Create Group
        </Button>
      </div>
    </Modal>
  );
};

export default GroupChatModal;
