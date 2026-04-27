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
    <nav className="bg-white border-b shadow-sm sticky top-0 z-50 dark:bg-gray-900">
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
            className="block w-full p-2 pl-10 text-sm rounded-lg border text-gray-900 
              dark:text-white bg-white dark:bg-gray-700 cursor-pointer"
          />
          <span className="absolute inset-y-0 left-3 flex items-center text-gray-500 dark:text-gray-300">
            🔍
          </span>
        </div>

        {/* User Menu */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen((prev) => !prev)}
            className="flex items-center bg-gray-800 rounded-full focus:outline-none"
          >
            <img src={user.pic} alt="avatar" className="w-9 h-9 rounded-full" />
          </button>

          {/* Dropdown */}
          {dropdownOpen && (
            <div className="absolute right-0 mt-3 w-48 bg-white dark:bg-gray-700 rounded-lg shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b dark:border-gray-600">
                <p className="font-medium text-gray-900 dark:text-white">
                  {user.name}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-300">
                  {user.email}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-600"
              >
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
