const STORAGE_KEY = "inkwell-theme";

/** Reads the theme that index.html's inline script already applied. */
export const getTheme = () =>
  document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";

/** Applies a theme and remembers it for the next first paint. */
export const setTheme = (theme) => {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Private browsing can block storage; the in-memory theme still works.
  }
};

/** Lets components react when the theme attribute changes. */
export const subscribeToTheme = (callback) => {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  return () => observer.disconnect();
};
