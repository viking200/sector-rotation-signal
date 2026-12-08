"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  const toggle = () => {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    const root = document.documentElement;

    // Apply the theme and force a style recalculation while transitions are
    // off, all in this tick, so nothing is left to fade in a later frame.
    root.dataset.themeSwitching = "";
    root.classList.remove("light", "dark");
    root.classList.add(next);
    root.style.colorScheme = next;
    void document.body.offsetHeight;
    delete root.dataset.themeSwitching;

    setTheme(next); // persists the choice
  };

  // Icons switch through CSS, so server and client markup always match. The
  // short fade is an animation, which the transition block does not affect.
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
