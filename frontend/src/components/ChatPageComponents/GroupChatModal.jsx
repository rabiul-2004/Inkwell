import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FaCheck, FaSearch, FaTimes, FaUserPlus } from "react-icons/fa";
import { ChatState } from "../../Context/ChatProvider";
import { chatApi } from "../../features/chat/api";
import { userApi } from "../../features/users/api";
import Modal from "../ui/Modal";
import Input from "../ui/Input";
import Button from "../ui/Button";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

/**
 * Creates a group chat. Members are picked from the same search endpoint the
 * drawer uses, and the chips stay visible while the admin builds the room.
 */
const GroupChatModal = ({ isOpen, onClose }) => {
  const { user, fetchChats, setSelectedChat } = ChatState();
  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  // Start every visit with a clean form.
  useEffect(() => {
    if (isOpen) return;
    setGroupName("");
    setSearch("");
    setResults([]);
    setSelectedUsers([]);
  }, [isOpen]);

  const handleSearch = async (event) => {
    event?.preventDefault();
    const term = search.trim();
    if (!term) return;

    setSearchLoading(true);
    try {
      const people = await userApi.search(term);
      setResults(people.filter((candidate) => candidate._id !== user._id));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to search users");
    } finally {
      setSearchLoading(false);
    }
  };

  const isSelected = (id) => selectedUsers.some((member) => member._id === id);

  const toggleUser = (person) => {
    setSelectedUsers((previous) =>
      previous.some((member) => member._id === person._id)
        ? previous.filter((member) => member._id !== person._id)
        : [...previous, person],
    );
  };

  const handleCreate = async () => {
    if (!groupName.trim()) {
      toast.error("Give the group a name");
      return;
    }
    if (selectedUsers.length < 2) {
      toast.error("Select at least 2 people");
      return;
    }

    setLoading(true);
    try {
      const chat = await chatApi.createGroup(
        groupName.trim(),
        selectedUsers.map((member) => member._id),
      );
      await fetchChats();
      setSelectedChat(chat);
      onClose();
      toast.success("Group created");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create group");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Start a group" size="lg">
      <div className="mb-5">
        <label htmlFor="group-name" className="mb-2 block text-sm font-medium text-slate-300">
          Group name
        </label>
        <Input
          id="group-name"
          type="text"
          value={groupName}
          onChange={(event) => setGroupName(event.target.value)}
          placeholder="The Sunday Letter Club"
          maxLength={80}
        />
      </div>

      <div className="mb-5">
        <label htmlFor="group-search" className="mb-2 block text-sm font-medium text-slate-300">
          Add members
        </label>
        <form onSubmit={handleSearch} className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <FaSearch
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500"
              aria-hidden="true"
            />
            <Input
              id="group-search"
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by name or email…"
              className="pl-9"
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            loading={searchLoading}
            disabled={!search.trim()}
          >
            Search
          </Button>
        </form>

        {selectedUsers.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Selected members">
            {selectedUsers.map((person) => (
              <li key={person._id}>
                <button
                  type="button"
                  onClick={() => toggleUser(person)}
                  className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/20"
                  aria-label={`Remove ${person.name}`}
                >
                  {person.name}
                  <FaTimes className="text-[10px]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <ul className="mt-3 max-h-48 space-y-1.5 overflow-y-auto">
          {results.map((person) => {
            const selected = isSelected(person._id);
            return (
              <li key={person._id}>
                <button
                  type="button"
                  onClick={() => toggleUser(person)}
                  aria-pressed={selected}
                  className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-colors ${
                    selected
                      ? "border-primary/40 bg-primary/10"
                      : "border-slate-700 hover:bg-slate-700/40"
                  }`}
                >
                  <span className="relative shrink-0">
                    <img
                      src={person.pic || DEFAULT_AVATAR}
                      alt=""
                      className="h-9 w-9 rounded-full border border-slate-700 object-cover"
                    />
                    {person.isOnline && (
                      <span
                        className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-slate-800 bg-emerald-500"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-100">
                      {person.name}
                    </span>
                    <span className="block truncate text-xs text-slate-400">{person.email}</span>
                  </span>
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                      selected
                        ? "border-primary bg-primary text-white"
                        : "border-slate-600 text-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    <FaCheck />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {!searchLoading && search && results.length === 0 && (
          <p className="mt-3 flex items-center gap-2 text-sm text-slate-400">
            <FaUserPlus aria-hidden="true" />
            No people matched that search.
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-700 pt-5">
        <p className="text-xs text-slate-400">
          {selectedUsers.length} selected
          {selectedUsers.length < 2 ? " · pick at least 2" : ""}
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={loading || selectedUsers.length < 2 || !groupName.trim()}
            loading={loading}
          >
            Create group
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default GroupChatModal;
