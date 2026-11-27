import { Section } from "@/components/layout/section";
import { projectStatus } from "@/lib/constants";
import { CheckCircle2, Circle, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

export function StatusSection() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-2">
          {/* Status */}
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl mb-6">
              Research Status
            </h2>
            <div className="space-y-3">
              {projectStatus.phases.map((phase, i) => (
                <div key={i} className="flex items-center gap-3">
                  {phase.status === "completed" ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                  ) : phase.status === "in-progress" ? (
                    <Loader2 className="h-5 w-5 text-primary animate-spin shrink-0" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground/30 shrink-0" />
                  )}
                  <span
                    className={`text-sm ${
                      phase.status === "planned"
                        ? "text-muted-foreground/60"
                        : "text-foreground"
                    }`}
                  >
                    {phase.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="flex flex-col justify-center">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl mb-4">
              Explore the Research
            </h2>
            <p className="text-muted-foreground mb-6 leading-relaxed">
              Dive into the research background, review the methodology, or
              explore the sector analysis dashboard with sample data. This
              project is actively being developed — the analytical pipeline will
              be integrated as it matures.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link href="/research">
                  Research Background
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/sectors">Sector Analysis</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
