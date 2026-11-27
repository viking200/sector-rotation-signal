import { AlertTriangle } from "lucide-react";
import { SAMPLE_DATA_DISCLAIMER } from "@/lib/constants";

interface SampleDataBadgeProps {
  compact?: boolean;
}

export function SampleDataBadge({ compact = false }: SampleDataBadgeProps) {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-xs text-amber-400 border border-amber-500/20">
        <AlertTriangle className="h-3 w-3" />
        <span>Sample Data</span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-lg bg-amber-500/5 border border-amber-500/10 px-4 py-3">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
      <p className="text-xs text-amber-400/80">{SAMPLE_DATA_DISCLAIMER}</p>
    </div>
  );
}
