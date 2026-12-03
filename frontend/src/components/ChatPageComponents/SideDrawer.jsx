import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { FaPenNib, FaSearch, FaTimes, FaUsers } from "react-icons/fa";
import { ChatState } from "../../Context/ChatProvider";
import { userApi } from "../../features/users/api";
import Brand from "../ui/Brand";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

const formatLastSeen = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
};

/**
 * Search drawer for finding people and opening a direct chat. It is a dialog
 * on mobile and a slide-over panel on desktop, with Escape and overlay close.
 */
const SideDrawer = ({ onGroupClick }) => {
  const { isDrawerOpen, setIsDrawerOpen, accessChat, fetchChats, setSelectedChat } = ChatState();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const searchRef = useRef(null);

  const closeDrawer = useCallback(() => setIsDrawerOpen(false), [setIsDrawerOpen]);

  useEffect(() => {
    if (!isDrawerOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeDrawer();
    };
    document.addEventListener("keydown", handleKeyDown);
    const timer = window.setTimeout(() => searchRef.current?.focus(), 120);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [isDrawerOpen, closeDrawer]);

  const handleSearch = async (event) => {
    event?.preventDefault();
    const term = search.trim();
    if (!term) return;

    setLoading(true);
    try {
      setResults(await userApi.search(term));
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to search users");
    } finally {
      setLoading(false);
    }
  };

  const handleUserClick = async (person) => {
    setOpeningId(person._id);
    try {
      const chat = await accessChat(person._id);
      if (!chat) return;

      await fetchChats();
      setSelectedChat(chat);
      closeDrawer();
      setSearch("");
      setResults([]);
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        className={`fixed inset-0 z-40 bg-black/55 backdrop-blur-sm transition-opacity duration-200 ${
          isDrawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Find people"
        aria-hidden={!isDrawerOpen}
        inert={!isDrawerOpen}
        className={`fixed left-0 top-0 z-50 flex h-[100dvh] w-[min(22rem,88vw)] flex-col border-r border-slate-700 bg-slate-800 shadow-2xl transition-transform duration-300 ease-out ${
          isDrawerOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-700 px-4 py-4">
          <Brand compact />
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close search"
            className="btn-ghost h-9 w-9 rounded-full p-0"
          >
            <FaTimes aria-hidden="true" />
          </button>
        </header>

        <div className="border-b border-slate-700 px-4 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400">
            Directory
          </p>
          <h2 className="font-display mt-1 text-2xl font-semibold tracking-tight text-slate-100">
            Find someone
          </h2>

          <form onSubmit={handleSearch} className="mt-4 flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <FaSearch
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-500"
                aria-hidden="true"
              />
              <input
                ref={searchRef}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Name or email…"
                aria-label="Search people by name or email"
                className="input-field pl-9"
                autoComplete="off"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !search.trim()}
              className="btn-primary shrink-0 px-4"
              aria-label="Search"
            >
              {loading ? "…" : "Go"}
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              closeDrawer();
              onGroupClick();
            }}
            className="btn-secondary mt-3 w-full justify-start text-sm"
          >
            <FaUsers aria-hidden="true" />
            Start a group instead
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {loading ? (
            <ul className="space-y-2" aria-label="Searching">
              {[0, 1, 2].map((row) => (
                <li key={row} className="flex items-center gap-3 rounded-xl p-3">
                  <span className="h-11 w-11 animate-pulse rounded-full bg-slate-700" />
                  <span className="flex-1 space-y-2">
                    <span className="block h-3 w-1/2 animate-pulse rounded bg-slate-700" />
                    <span className="block h-3 w-3/4 animate-pulse rounded bg-slate-700/70" />
                  </span>
                </li>
              ))}
            </ul>
          ) : results.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <span className="font-display flex h-14 w-14 items-center justify-center rounded-full border border-slate-700 bg-slate-900/40 text-2xl text-primary">
                <FaPenNib aria-hidden="true" />
              </span>
              <p className="font-display mt-4 text-xl text-slate-100">
                {search ? "No one by that name" : "Who are we writing to?"}
              </p>
              <p className="mt-2 max-w-[15rem] text-sm leading-relaxed text-slate-400">
                {search
                  ? "Try a different spelling, or search by email address."
                  : "Search the directory to open a direct conversation."}
              </p>
            </div>
          ) : (
            <ul className="space-y-1.5">
              {results.map((person) => (
                <li key={person._id}>
                  <button
                    type="button"
                    onClick={() => handleUserClick(person)}
                    disabled={openingId === person._id}
                    className="flex w-full items-center gap-3 rounded-xl border border-transparent p-3 text-left transition-colors hover:border-slate-700 hover:bg-slate-700/40 disabled:opacity-60"
                  >
                    <span className="relative shrink-0">
                      <img
                        src={person.pic || DEFAULT_AVATAR}
                        alt=""
                        className="h-11 w-11 rounded-full border border-slate-700 object-cover"
                      />
                      {person.isOnline && (
                        <span
                          className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-800 bg-emerald-500"
                          aria-label="Online"
                        />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-slate-100">
                        {person.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-slate-400">
                        {person.isOnline
                          ? "Online now"
                          : person.lastSeen
                            ? `Last seen ${formatLastSeen(person.lastSeen)}`
                            : person.email}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-primary">
                      {openingId === person._id ? "Opening" : "Chat"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
};

export default SideDrawer;
