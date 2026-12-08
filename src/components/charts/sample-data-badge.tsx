import { AlertTriangle } from "lucide-react";
import { SAMPLE_DATA_DISCLAIMER } from "@/lib/constants";

interface SampleDataBadgeProps {
  compact?: boolean;
}

export function SampleDataBadge({ compact = false }: SampleDataBadgeProps) {
  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md bg-caution/10 px-2 py-1 text-xs text-caution-strong border border-caution/20">
        <AlertTriangle className="h-3 w-3" />
        <span>Sample Data</span>
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-lg bg-caution/5 border border-caution/10 px-4 py-3">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-caution-strong" />
      <p className="text-xs text-caution-strong">{SAMPLE_DATA_DISCLAIMER}</p>
    </div>
  );
}
