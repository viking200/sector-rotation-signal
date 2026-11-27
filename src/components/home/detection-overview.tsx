import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import { Volume2, Activity, GitBranch } from "lucide-react";

const detections = [
  {
    icon: Volume2,
    title: "Volume Divergence",
    description:
      "Monitoring whether abnormal trading volume in specific sectors, relative to their historical norms, may indicate capital reallocation before it becomes visible in price.",
    metric: "Volume Ratio",
  },
  {
    icon: Activity,
    title: "Volatility Divergence",
    description:
      "Tracking the spread between realized and implied volatility across sectors to test whether widening spreads in certain sectors may precede broader market stress.",
    metric: "Vol Spread",
  },
  {
    icon: GitBranch,
    title: "Rotation Patterns",
    description:
      "Analyzing the direction and magnitude of relative strength changes between sectors to identify systematic rotation that may correlate with regime transitions.",
    metric: "Rotation Score",
  },
];

export function DetectionOverview() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            What the System Aims to Detect
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            The planned analytical system will investigate three primary signal
            categories, testing whether they carry predictive information about
            market regime changes.
          </p>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {detections.map((item, i) => (
            <Card key={i} className="relative overflow-hidden bg-card/50 hover:bg-card/80 transition-colors">
              <CardContent className="pt-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <item.icon className="h-6 w-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                  {item.description}
                </p>
                <div className="inline-flex items-center gap-1.5 rounded-md bg-accent px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  Key Metric: {item.metric}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Section>
  );
}
