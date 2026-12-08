import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

interface DisclosureProps {
  summary: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
  className?: string;
  summaryClassName?: string;
}

/** Native <details> panel: keyboard accessible, no client JavaScript. */
export function Disclosure({
  summary,
  children,
  defaultOpen,
  className,
  summaryClassName,
}: DisclosureProps) {
  return (
    <details className={cn("group", className)} open={defaultOpen}>
      <summary
        className={cn(
          "flex cursor-pointer list-none items-center justify-between gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden",
          summaryClassName
        )}
      >
        {summary}
        <ChevronDown
          className="h-4 w-4 shrink-0 text-muted-foreground group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-100"
          aria-hidden="true"
        />
      </summary>
      {children}
    </details>
  );
}
