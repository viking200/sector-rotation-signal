import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  description: string;
  badge?: string;
  className?: string;
}

export function PageHeader({ title, description, badge, className }: PageHeaderProps) {
  return (
    <div className={cn("space-y-2", className)}>
      {badge && (
        <Badge variant="outline" className="text-xs text-muted-foreground mb-2">
          {badge}
        </Badge>
      )}
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="max-w-3xl text-lg text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
