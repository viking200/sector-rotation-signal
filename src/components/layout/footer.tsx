import { IS_LIVE_DATA, siteConfig } from "@/lib/constants";
import { Separator } from "@/components/ui/separator";

export function Footer() {
  return (
    <footer className="border-t border-border/40">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <p className="text-sm font-medium text-foreground">
              {siteConfig.name}
            </p>
            <p className="text-xs text-muted-foreground">
              {siteConfig.tagline}
            </p>
          </div>
          <div className="flex flex-col items-center gap-1 sm:items-end">
            <p className="text-xs text-muted-foreground">
              {IS_LIVE_DATA
                ? "Research Project — Descriptive Results Only"
                : "Research Project — Sample Data Mode"}
            </p>
            <p className="text-xs text-muted-foreground/60">
              This project does not provide investment advice.
            </p>
          </div>
        </div>
        <Separator className="my-6 opacity-50" />
        <p className="text-center text-xs text-muted-foreground/50">
          Built as a Data Engineering portfolio project.{" "}
          {IS_LIVE_DATA
            ? "Dashboards use end-of-day market data; the home page example is synthetic."
            : "All data shown is synthetic and for demonstration only."}
        </p>
      </div>
    </footer>
  );
}
