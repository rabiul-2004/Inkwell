import { useState, useEffect, useRef } from "react";
import { ChatState } from "../../Context/ChatProvider";
import { useNavigate } from "react-router-dom";

const Header = () => {
  const { user, setUser, setIsDrawerOpen } = ChatState();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  const handleLogout = () => {
    localStorage.removeItem("userInfo");
    setUser(null);
    navigate("/login");
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <nav className="bg-slate-800/80 backdrop-blur-xl border-b border-slate-700 sticky top-0 z-50">
      <div className="max-w-screen-xl flex items-center justify-between mx-auto p-4">
        {/* Search Bar Trigger */}
        <div
          onClick={() => setIsDrawerOpen(true)}
          className="relative w-full max-w-xs md:max-w-sm cursor-pointer"
        >
          <input
            type="text"
            placeholder="Search users..."
            readOnly
            className="block w-full p-2.5 pl-10 text-sm rounded-xl border border-slate-600 bg-slate-700/50 text-slate-200 placeholder-slate-400 cursor-pointer hover:bg-slate-700 transition-colors"
          />
          <span className="absolute inset-y-0 left-3 flex items-center text-slate-400">
            🔍
          </span>
        </div>

        {/* User Menu */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center bg-linear-to-br from-primary to-primary-hover rounded-full focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-slate-900 transition-all duration-200 hover:shadow-lg hover:shadow-primary/25"
          >
            <div className="relative">
              <img src={user.pic || "https://www.shutterstock.com/image-vector/user-profile-icon-vector-avatar-600nw-2558760599.jpg"} alt="avatar" className="w-10 h-10 rounded-full" />
              <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-slate-800 shadow-lg" />
            </div>
          </button>

          {/* Dropdown */}
          {dropdownOpen && (
            <div className="absolute right-0 mt-3 w-52 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700">
                <p className="font-medium text-slate-100">
                  {user.name}
                </p>
                <p className="text-sm text-slate-400 truncate">
                  {user.email}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2.5 text-sm text-slate-300 hover:bg-slate-700 transition-colors flex items-center gap-2"
              >
                <span>🚪</span>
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
