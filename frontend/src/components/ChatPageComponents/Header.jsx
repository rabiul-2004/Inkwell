import { useEffect, useRef, useState } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { useNavigate } from "react-router-dom";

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
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <nav className="sticky top-0 z-50 border-b border-slate-700 bg-slate-800/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-screen-xl items-center justify-between p-4">
        <button
          type="button"
          onClick={() => setIsDrawerOpen(true)}
          className="relative w-full max-w-xs cursor-pointer rounded-xl border border-slate-600 bg-slate-700/50 p-2.5 pl-10 text-left text-sm text-slate-400 transition-colors hover:bg-slate-700 md:max-w-sm"
          aria-label="Search users"
        >
          Search users...
          <span
            className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400"
            aria-hidden="true"
          >
            🔍
          </span>
        </button>

        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setDropdownOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={dropdownOpen}
            aria-label="Account menu"
            className="flex items-center rounded-full bg-linear-to-br from-primary to-primary-hover transition-all duration-200 hover:shadow-lg hover:shadow-primary/25 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-slate-900"
          >
            <div className="relative">
              <img
                src={user.pic || DEFAULT_AVATAR}
                alt=""
                className="h-10 w-10 rounded-full"
              />
              <div className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-slate-800 bg-green-500 shadow-lg" />
            </div>
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-3 w-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-800 shadow-2xl"
            >
              <div className="border-b border-slate-700 px-4 py-3">
                <p className="font-medium text-slate-100">{user.name}</p>
                <p className="truncate text-sm text-slate-400">{user.email}</p>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-300 transition-colors hover:bg-slate-700"
              >
                <span aria-hidden="true">🚪</span>
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Header;
