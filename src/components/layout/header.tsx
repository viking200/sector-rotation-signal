"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, Activity } from "lucide-react";
import { cn } from "@/lib/utils";
import { IS_LIVE_DATA, navigation, siteConfig } from "@/lib/constants";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export function Header() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-7xl items-center px-4 sm:px-6 lg:px-8">
        {/* Logo / Project Name */}
        <Link href="/" className="mr-6 flex items-center space-x-2">
          {/* Logo placeholder — replace with actual logo later */}
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary/10">
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <span className="hidden whitespace-nowrap font-semibold sm:inline-block md:hidden lg:inline-block">
            {siteConfig.name}
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden flex-1 items-center space-x-1 md:flex">
          {navigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "px-3 py-2 text-sm font-medium rounded-md motion-safe:transition-colors motion-safe:duration-150",
                pathname === item.href
                  ? "text-primary-strong bg-primary/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Demo indicator */}
          <Badge variant="outline" className="hidden whitespace-nowrap text-xs text-muted-foreground md:inline-flex">
            {IS_LIVE_DATA ? "End-of-Day Data" : "Demo Data"}
          </Badge>

          <ThemeToggle />

          {/* Mobile menu button */}
          <button
            className="inline-flex items-center justify-center rounded-md p-2 text-muted-foreground hover:text-foreground md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div className="border-t border-border md:hidden">
          <nav className="mx-auto max-w-7xl space-y-1 px-4 py-3 sm:px-6">
            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "block rounded-md px-3 py-2 text-sm font-medium motion-safe:transition-colors motion-safe:duration-150",
                  pathname === item.href
                    ? "text-primary-strong bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                )}
              >
                {item.label}
                <span className="block text-xs text-muted-foreground font-normal mt-0.5">
                  {item.description}
                </span>
              </Link>
            ))}
            <div className="pt-2">
              <Badge variant="outline" className="text-xs text-muted-foreground">
                {IS_LIVE_DATA ? "End-of-Day Data" : "Demo Data"}
              </Badge>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
