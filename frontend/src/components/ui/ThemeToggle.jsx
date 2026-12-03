import { useSyncExternalStore } from "react";
import { FaMoon, FaSun } from "react-icons/fa";
import { getTheme, setTheme, subscribeToTheme } from "../../lib/theme";

/**
 * Light/dark switch. The first paint is handled by an inline script in
 * index.html; this component keeps the attribute and storage in sync.
 */
const ThemeToggle = ({ className = "" }) => {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, () => "light");
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`btn-ghost h-10 w-10 rounded-full p-0 ${className}`}
    >
      {isDark ? <FaSun aria-hidden="true" /> : <FaMoon aria-hidden="true" />}
    </button>
  );
};

export default ThemeToggle;
