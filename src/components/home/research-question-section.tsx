import { Section } from "@/components/layout/section";
import { HelpCircle } from "lucide-react";

export function ResearchQuestionSection() {
  return (
    <Section>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 text-primary mb-4">
            <HelpCircle className="h-5 w-5" />
            <span className="text-sm font-medium uppercase tracking-wider">
              Core Research Question
            </span>
          </div>
          <blockquote className="text-2xl font-semibold tracking-tight sm:text-3xl">
            &ldquo;When do sector rotations precede broader market
            corrections?&rdquo;
          </blockquote>
          <p className="mt-6 text-muted-foreground leading-relaxed">
            Market history suggests that capital flows between sectors can shift
            before broad indices decline. This project investigates whether
            measurable patterns in sector-level volume and volatility divergence
            can serve as early indicators of market regime changes.
          </p>
        </div>
      </div>
    </Section>
  );
}
