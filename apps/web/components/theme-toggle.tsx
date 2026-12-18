"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const isDark = root.classList.toggle("dark");
    try {
      localStorage.setItem("veyra-theme", isDark ? "dark" : "light");
    } catch {
      // Storage can be unavailable in hardened browser profiles; the class
      // change still applies for this session.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Toggle colour theme"
      className="group relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line/70 bg-surface/70 text-muted transition-[transform,border-color,color,background-color] duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5 hover:border-line-strong hover:text-ink active:scale-90"
    >
      <Moon
        className="size-4 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:-rotate-[18deg] group-hover:scale-110 dark:scale-0 dark:-rotate-90 dark:opacity-0"
        aria-hidden
      />
      <Sun
        className="absolute size-4 scale-0 rotate-90 opacity-0 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:rotate-[24deg] dark:scale-100 dark:rotate-0 dark:opacity-100"
        aria-hidden
      />
    </button>
  );
}
