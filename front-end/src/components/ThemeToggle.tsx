"use client";

import { useCallback, useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export type SorgTheme = "dark" | "light";

const THEME_EVENT = "sorg-theme-change";

export function useSorgTheme(): {
  theme: SorgTheme;
  setTheme: (next: SorgTheme) => void;
  toggleTheme: () => void;
} {
  const [theme, setThemeState] = useState<SorgTheme>("dark");

  useEffect(() => {
    const current =
      document.documentElement.getAttribute("data-theme") === "light"
        ? "light"
        : "dark";
    setThemeState(current);

    function handleCustom(e: Event) {
      const detail = (e as CustomEvent<SorgTheme>).detail;
      if (detail === "light" || detail === "dark") {
        setThemeState(detail);
      }
    }
    window.addEventListener(THEME_EVENT, handleCustom);
    return () => window.removeEventListener(THEME_EVENT, handleCustom);
  }, []);

  const setTheme = useCallback((next: SorgTheme) => {
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("sorg-theme", next);
    } catch {
      // ignore storage errors
    }
    setThemeState(next);
    window.dispatchEvent(new CustomEvent<SorgTheme>(THEME_EVENT, { detail: next }));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [setTheme, theme]);

  return { theme, setTheme, toggleTheme };
}

export function ThemeToggle() {
  const { theme, toggleTheme } = useSorgTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={
        theme === "dark"
          ? "Alternar para tema claro"
          : "Alternar para tema escuro"
      }
      title={theme === "dark" ? "Tema claro" : "Tema escuro"}
      className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
    >
      {theme === "dark" ? (
        <Sun className="h-3.5 w-3.5" />
      ) : (
        <Moon className="h-3.5 w-3.5" />
      )}
    </button>
  );
}
