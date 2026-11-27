import { HeroSection } from "@/components/home/hero-section";
import { ResearchQuestionSection } from "@/components/home/research-question-section";
import { WhyRotationMatters } from "@/components/home/why-rotation-matters";
import { DetectionOverview } from "@/components/home/detection-overview";
import { SystemOverview } from "@/components/home/system-overview";
import { ExampleSignal } from "@/components/home/example-signal";
import { ArchitectureSection } from "@/components/home/architecture-section";
import { StatusSection } from "@/components/home/status-section";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ResearchQuestionSection />
      <WhyRotationMatters />
      <DetectionOverview />
      <SystemOverview />
      <ExampleSignal />
      <ArchitectureSection />
      <StatusSection />
    </>
  );
}
