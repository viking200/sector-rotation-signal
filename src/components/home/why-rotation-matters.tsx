import { Section } from "@/components/layout/section";
import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, RefreshCw, Shield, BarChart3 } from "lucide-react";

const reasons = [
  {
    icon: TrendingUp,
    title: "Leading Indicator Potential",
    description:
      "Sector-level capital flows may shift before aggregate market indices reflect stress, potentially offering an early warning mechanism.",
  },
  {
    icon: RefreshCw,
    title: "Business Cycle Connection",
    description:
      "Sector rotation has historically been linked to economic cycles. Understanding these patterns may help identify where in the cycle the market is positioned.",
  },
  {
    icon: Shield,
    title: "Risk Management",
    description:
      "If rotation patterns can be detected systematically, they could inform defensive positioning and risk-aware allocation strategies.",
  },
  {
    icon: BarChart3,
    title: "Quantifiable Signals",
    description:
      "Volume and volatility are directly observable market data. Divergence between sectors in these metrics may be quantifiable and testable.",
  },
];

export function WhyRotationMatters() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Why Sector Rotation Matters
          </h2>
          <p className="mt-2 max-w-3xl text-muted-foreground">
            Sector rotation is the observable movement of capital between market sectors,
            often reflecting changing investor expectations about economic conditions.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((reason, i) => (
            <Card key={i} className="bg-card/50 hover:bg-card/80 transition-colors">
              <CardContent className="pt-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <reason.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="font-semibold mb-2">{reason.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {reason.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </Section>
  );
}
