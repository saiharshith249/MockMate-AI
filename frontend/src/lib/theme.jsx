import { createContext, useContext, useEffect, useState } from "react";

// App-wide theme: "dark" (the present MockMate look) or "light"
// (whole app in a white theme). Persisted in localStorage and applied
// as data-theme on <html>, which the stylesheets read.
const ThemeContext = createContext({
  theme: "dark",
  setTheme: () => {},
});

const STORAGE_KEY = "mockmate-theme";

function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch (error) {
    // Storage unavailable (private mode, etc.) — fall back to dark.
  }
  return "dark";
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStoredTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch (error) {
      // Ignore storage failures; the theme still applies this session.
    }
  }, [theme]);

  const setTheme = (next) => {
    if (next === "light" || next === "dark") setThemeState(next);
  };

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
