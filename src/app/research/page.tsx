import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen,
  RefreshCw,
  Layers,
  Volume2,
  Activity,
  FlaskConical,
  HelpCircle,
  Target,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Research",
  description:
    "Research background on sector rotation, market regimes, volume divergence, and volatility divergence. Clearly stated hypotheses and research questions.",
};

const sections = [
  {
    id: "background",
    icon: BookOpen,
    title: "Background",
    badge: "Established Concept",
    content: [
      "Sector rotation refers to the observable movement of investment capital between different sectors of the economy, typically in response to changing macroeconomic conditions, monetary policy, and investor risk appetite.",
      "Academic and practitioner research has long recognized that different sectors tend to outperform at different stages of the economic cycle. Defensive sectors such as Utilities and Consumer Staples historically show relative strength during late-cycle and recessionary periods, while cyclical sectors like Technology and Consumer Discretionary tend to lead during expansionary phases.",
      "While these broad patterns are well-documented, the specific mechanisms by which sector-level capital flows might precede broader market movements remain less well understood, particularly from a quantitative, data-engineering perspective.",
    ],
  },
  {
    id: "sector-rotation",
    icon: RefreshCw,
    title: "Sector Rotation",
    badge: "Established Concept",
    content: [
      "The U.S. equity market is commonly divided into 11 Global Industry Classification Standard (GICS) sectors, each representing a distinct segment of the economy: Technology, Healthcare, Financials, Energy, Consumer Discretionary, Consumer Staples, Industrials, Materials, Utilities, Real Estate, and Communication Services.",
      "Rotation between these sectors is typically measured through relative strength analysis — comparing each sector's performance against a broad market benchmark (such as the S&P 500) over various time horizons. When relative strength in one sector increases while another decreases, it may suggest capital is flowing between them.",
      "The direction of this rotation — specifically whether capital is moving from cyclical/growth sectors toward defensive/value sectors — has historically been associated with increasing caution about economic conditions.",
    ],
  },
  {
    id: "market-regimes",
    icon: Layers,
    title: "Market Regimes",
    badge: "Analytical Framework",
    content: [
      "Market regimes represent distinct states of market behavior characterized by different patterns of return, volatility, and correlation. This project proposes classifying market conditions into four regimes:",
    ],
  },
  {
    id: "volume-divergence",
    icon: Volume2,
    title: "Volume Divergence",
    badge: "Under Investigation",
    content: [
      "Trading volume reflects the intensity of market participation and conviction behind price movements. Volume divergence occurs when trading activity in certain sectors deviates significantly from its prior 20-day norm.",
      "The hypothesis under investigation is that statistically unusual volume (|volumeZScore| ≥ 2.0) in defensive sectors, concurrent with shifts in cyclical sectors, may precede broader market corrections. This is based on the reasoning that institutional investors may begin reallocating capital before their actions are fully reflected in price movements.",
      "The system calculates sector-level volume ratios and rolling 20-day volume z-scores (excluding the current day to avoid look-ahead contamination), identifies unusual volume events, and describes how they lined up with past market drawdowns. No formal hypothesis test is performed.",
    ],
  },
  {
    id: "volatility-divergence",
    icon: Activity,
    title: "Volatility Divergence",
    badge: "Under Investigation",
    content: [
      "Volatility divergence examines the behavior of 10-day and 20-day sector realized volatility relative to both the S&P 500 benchmark (volVsSpy) and broad market expectations reflected by ^VIX.",
      "Comparing sector realized volatility against market-level ^VIX gives the VIX − realized volatility spread (vix − sectorRealizedVol). When cyclical sector volatility surges faster than broad VIX or defensive sectors, this spread compresses or turns negative, signaling rising sector-level stress.",
      "An open question is whether cross-sector volatility divergence (realized vol, volVsSpy, and the VIX − realized volatility spread), combined with volume z-scores, indicates regime changes better than either signal in isolation. The system computes these measures but does not formally test that comparison.",
    ],
  },
];

const regimes = [
  {
    name: "Risk-On",
    color: "bg-emerald-500",
    description: "Broad market advance with leadership from cyclical and growth sectors. Low volatility, normal volume patterns.",
  },
  {
    name: "Rotation",
    color: "bg-amber-500",
    description: "Transitional period where relative strength is shifting between sectors. Volume and volatility divergence may be emerging.",
  },
  {
    name: "Risk-Off",
    color: "bg-orange-500",
    description: "Defensive positioning with capital flowing to lower-beta sectors. Increasing volatility and divergent volume patterns.",
  },
  {
    name: "Crisis",
    color: "bg-red-500",
    description: "Broad market decline with elevated correlation, spiking volatility, and extreme volume conditions across sectors.",
  },
];

const hypotheses = [
  "Sector rotation patterns, measured through relative strength changes across GICS sectors, may exhibit detectable patterns prior to broad market corrections.",
  "Volume divergence between cyclical and defensive sectors may serve as an early indicator of changing market regimes.",
  "Volatility divergence across sectors — measured via realized volatility relative to SPY (volVsSpy) and the VIX − realized volatility spread — may provide complementary information to volume-based signals.",
  "Combined volume and volatility divergence signals may offer improved detection capability compared to either signal category alone.",
];

const questions = [
  "Do systematic sector rotation patterns precede broad market corrections with statistically significant frequency?",
  "What is the typical lead time between detectable rotation signals and subsequent market stress events?",
  "Which signal combinations (volume divergence, volatility divergence, relative strength changes) provide the most reliable detection?",
  "Can market regimes be classified in near-real-time using sector-level volume and volatility data?",
  "How do false positive rates compare across different signal thresholds and combinations?",
];

export default function ResearchPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <PageHeader
        title="Research"
        description="Background concepts, research hypotheses, and the questions this project aims to investigate."
        badge="Research Phase"
      />

      {/* Main sections */}
      {sections.map((section) => (
        <Section key={section.id} id={section.id}>
          <div className="flex items-start gap-3 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
              <section.icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl font-bold">{section.title}</h2>
                <Badge
                  variant={section.badge === "Under Investigation" ? "warning" : "secondary"}
                  className="text-[10px]"
                >
                  {section.badge}
                </Badge>
              </div>
            </div>
          </div>
          <div className="space-y-4 pl-[52px]">
            {section.content.map((paragraph, i) => (
              <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                {paragraph}
              </p>
            ))}
          </div>

          {/* Regime cards for market regimes section */}
          {section.id === "market-regimes" && (
            <div className="grid gap-3 sm:grid-cols-2 mt-6 pl-[52px]">
              {regimes.map((regime, i) => (
                <Card key={i} className="bg-card/50">
                  <CardContent className="pt-4 pb-4">
                    <div className="flex items-center gap-2 mb-2">
                      <span className={`h-3 w-3 rounded-full ${regime.color}`} />
                      <span className="font-semibold text-sm">{regime.name}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {regime.description}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </Section>
      ))}

      {/* Hypotheses */}
      <Section id="hypotheses">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <FlaskConical className="h-5 w-5 text-primary" />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-xl font-bold">Research Hypotheses</h2>
              <Badge variant="warning" className="text-[10px]">
                Not Formally Tested
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              The following hypotheses are stated as testable propositions, not as
              established conclusions. Historical analysis so far is descriptive only.
            </p>
          </div>
        </div>
        <div className="space-y-3 pl-[52px]">
          {hypotheses.map((h, i) => (
            <div key={i} className="flex gap-3 rounded-lg border border-border/40 bg-card/30 p-4">
              <span className="text-xs font-mono text-primary/60 shrink-0 mt-0.5">
                H{i + 1}
              </span>
              <p className="text-sm text-muted-foreground leading-relaxed">{h}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Research Questions */}
      <Section id="questions">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <HelpCircle className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Research Questions</h2>
        </div>
        <div className="space-y-2 pl-[52px]">
          {questions.map((q, i) => (
            <div key={i} className="flex gap-3 py-2">
              <span className="text-xs font-mono text-primary/60 shrink-0 mt-0.5">
                Q{i + 1}
              </span>
              <p className="text-sm text-muted-foreground">{q}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* Expected Contribution */}
      <Section id="contribution">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 shrink-0">
            <Target className="h-5 w-5 text-primary" />
          </div>
          <h2 className="text-xl font-bold">Expected Contribution</h2>
        </div>
        <div className="space-y-4 pl-[52px]">
          <p className="text-sm text-muted-foreground leading-relaxed">
            This project aims to contribute in two primary areas:
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Financial Analysis</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A systematic, data-driven framework for evaluating sector rotation
                  as a potential leading indicator. The results describe how the
                  investigated signals lined up with past drawdowns, including
                  their limitations; statistical significance is not tested.
                </p>
              </CardContent>
            </Card>
            <Card className="bg-card/50">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Data Engineering</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  A complete, end-to-end data pipeline demonstrating modern data
                  engineering practices: ingestion, validation, transformation,
                  feature engineering, analytical modeling, and interactive
                  visualization — applied to a real-world financial domain.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </Section>
    </div>
  );
}
