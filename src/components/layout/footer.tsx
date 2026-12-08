import { IS_LIVE_DATA } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-2 px-4 py-8 text-center sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-foreground">
          Sector Rotation Signals · Analytical &amp; Data Engineering Prototype
        </p>
        <p className="max-w-3xl text-xs text-muted-foreground">
          {IS_LIVE_DATA
            ? "End-of-day equity and volatility data (through 2026-11-30; sample fixtures used where noted)."
            : "Dashboards show synthetic sample data, not actual market data."}{" "}
          Presented strictly for descriptive research and software engineering
          demonstration—not financial, investment, or trading advice.
        </p>
      </div>
    </footer>
  );
}
