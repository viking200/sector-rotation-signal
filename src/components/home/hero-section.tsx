import Link from "next/link";
import { ArrowRight, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-border/40">
      {/* Subtle background pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_hsl(210_100%_60%/0.08),_transparent_50%)]" />

      <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          {/* Research badge */}
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border/60 bg-accent/30 px-4 py-1.5">
            <Activity className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-medium text-muted-foreground">
              Data Engineering Research Project
            </span>
          </div>

          {/* Title */}
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
            <span className="block">Sector Rotation</span>
            <span className="block text-gradient mt-1">Signals</span>
          </h1>

          {/* Subtitle */}
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            Investigating whether changes in sector relative strength, volume, and
            volatility can identify rotation regimes that precede broader market
            stress.
          </p>

          {/* Signal dots animation */}
          <div className="my-10 flex items-center justify-center gap-3">
            {[
              { label: "Volume", delay: "0s" },
              { label: "Rotation", delay: "0.5s" },
              { label: "Volatility", delay: "1s" },
              { label: "Regime", delay: "1.5s" },
              { label: "Signal", delay: "2s" },
            ].map((dot, i) => (
              <div key={i} className="flex flex-col items-center gap-2">
                <div
                  className="h-2.5 w-2.5 rounded-full bg-primary animate-pulse-slow"
                  style={{ animationDelay: dot.delay }}
                />
                <span className="text-[10px] font-medium text-muted-foreground/60 uppercase tracking-wider">
                  {dot.label}
                </span>
              </div>
            ))}
          </div>

          {/* CTAs */}
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
            <Button asChild size="lg">
              <Link href="/research">
                Explore the Research
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/methodology">View Methodology</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
