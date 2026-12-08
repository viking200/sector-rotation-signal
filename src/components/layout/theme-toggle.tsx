"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRef } from "react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  const timer = useRef<number>();

  const toggle = () => {
    const root = document.documentElement;
    root.dataset.themeSwitching = "";
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
    // Hold long enough for the new theme to paint before transitions return.
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(
      () => delete root.dataset.themeSwitching,
      100
    );
  };

  // Icons switch through CSS, so server and client markup always match. The
  // short fade is an animation, so the transition block above leaves it alone.
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light and dark theme"
      title="Toggle light and dark theme"
      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Sun
        className="hidden h-4 w-4 dark:block motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-100"
        aria-hidden="true"
      />
      <Moon
        className="h-4 w-4 dark:hidden motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-100"
        aria-hidden="true"
      />
    </button>
  );
}
