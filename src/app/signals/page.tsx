import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { SignalsDashboard } from "@/components/signals/signals-dashboard";
import { IS_LIVE_DATA } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Signals",
  description:
    "Market regime classification, rotation signals, signal event history, and historical correction analysis for the Sector Rotation Signals research project.",
};

export default function SignalsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Signals"
        description="Market regime classification, rotation signals, and historical correction analysis."
        badge={IS_LIVE_DATA ? "End-of-Day Data" : "Sample Data"}
      />

      <Section className="py-6 sm:py-6">
        <SignalsDashboard />
      </Section>
    </div>
  );
}
