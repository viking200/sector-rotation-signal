import { AlertTriangle, Info } from "lucide-react";
import { SampleDataBadge } from "@/components/charts/sample-data-badge";
import { IS_LIVE_DATA } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export function DataNotice({ asOf }: { asOf?: string }) {
  if (!IS_LIVE_DATA) return <SampleDataBadge />;

  return (
    <div className="flex items-start gap-2 rounded-lg bg-primary/5 border border-primary/10 px-4 py-3">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
      <p className="text-xs text-muted-foreground">
        {asOf ? `End-of-day data through ${formatDate(asOf)}.` : "End-of-day data."}{" "}
        Results are descriptive only and are not investment advice.
      </p>
    </div>
  );
}

export function DataLoadError() {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg bg-destructive/5 border border-destructive/30 px-4 py-3"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
      <p className="text-xs text-muted-foreground">
        Data could not be loaded. Check that the API server is running, then
        reload the page.
      </p>
    </div>
  );
}
