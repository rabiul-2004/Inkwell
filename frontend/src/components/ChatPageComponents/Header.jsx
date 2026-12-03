import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaSearch, FaSignOutAlt } from "react-icons/fa";
import { ChatState } from "../../Context/ChatProvider";
import Brand from "../ui/Brand";
import ThemeToggle from "../ui/ThemeToggle";

const DEFAULT_AVATAR =
  "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg";

const Header = () => {
  const { user, logout, setIsDrawerOpen } = ChatState();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setDropdownOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <nav className="z-40 shrink-0 border-b border-slate-700 bg-slate-800/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-3 py-3 sm:px-5">
        <Brand compact className="min-w-0" />

        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className="group flex h-10 flex-1 items-center gap-2.5 rounded-full border border-slate-700 bg-slate-900/50 px-4 text-left text-sm text-slate-400 transition-colors hover:border-slate-600 hover:text-slate-200 sm:max-w-md"
          aria-label="Search people to start a chat"
        >
          <FaSearch className="shrink-0 text-xs" aria-hidden="true" />
          <span className="truncate">Find someone to talk to…</span>
        </button>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />

          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((previous) => !previous)}
              aria-haspopup="menu"
              aria-expanded={dropdownOpen}
              aria-label="Account menu"
              className="rounded-full transition-transform duration-200 hover:scale-[1.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <img
                src={user.pic || DEFAULT_AVATAR}
                alt=""
                className="h-10 w-10 rounded-full border-2 border-slate-700 object-cover"
              />
            </button>

            {dropdownOpen && (
              <div
                role="menu"
                className="animate-rise absolute right-0 mt-3 w-56 overflow-hidden rounded-2xl border border-slate-700 bg-slate-800 shadow-2xl"
              >
                <div className="border-b border-slate-700 px-4 py-3">
                  <p className="truncate font-semibold text-slate-100">{user.name}</p>
                  <p className="truncate text-xs text-slate-400">{user.email}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-sm text-slate-300 transition-colors hover:bg-slate-700"
                >
                  <FaSignOutAlt aria-hidden="true" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Header;
