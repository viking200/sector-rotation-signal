import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { SectorsDashboard } from "@/components/sectors/sectors-dashboard";
import { IS_LIVE_DATA } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Sector Analysis",
  description:
    "Interactive sector analysis dashboard — performance rankings, volume anomalies, volatility surface, relative strength, and rotation scoring across all 11 GICS sector SPDR ETFs.",
};

export default function SectorsPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Sector Analysis"
        description="Compare performance, volume patterns, volatility structure, and rotation scores across all 11 GICS sector SPDR ETFs."
        badge={IS_LIVE_DATA ? "End-of-Day Data" : "Sample Data"}
      />

      <Section>
        <SectorsDashboard />
      </Section>
    </div>
  );
}
