export const siteConfig = {
  name: "Sector Rotation Signals",
  description:
    "Detecting Market Regime Changes Through Volume & Volatility Divergence",
  tagline: "A Data Engineering Research Project",
  url: "https://sector-rotation-signals.vercel.app",
} as const;

export interface NavItem {
  label: string;
  href: string;
  description: string;
}

export const navigation: NavItem[] = [
  {
    label: "Home",
    href: "/",
    description: "Project overview and research summary",
  },
  {
    label: "Research",
    href: "/research",
    description: "Research background and hypotheses",
  },
  {
    label: "Methodology",
    href: "/methodology",
    description: "Analytical workflow and pipeline design",
  },
  {
    label: "Sectors",
    href: "/sectors",
    description: "Sector analysis dashboard",
  },
  {
    label: "Signals",
    href: "/signals",
    description: "Market regime signals and history",
  },
  {
    label: "About",
    href: "/about",
    description: "Project motivation and roadmap",
  },
];

export const sectorColors: Record<string, string> = {
  "Technology": "hsl(199, 89%, 48%)",
  "Healthcare": "hsl(160, 60%, 45%)",
  "Financials": "hsl(30, 80%, 55%)",
  "Energy": "hsl(0, 72%, 51%)",
  "Consumer Discretionary": "hsl(280, 65%, 60%)",
  "Consumer Staples": "hsl(120, 40%, 50%)",
  "Industrials": "hsl(45, 70%, 50%)",
  "Materials": "hsl(190, 50%, 50%)",
  "Utilities": "hsl(210, 30%, 55%)",
  "Real Estate": "hsl(340, 60%, 55%)",
  "Communication Services": "hsl(260, 50%, 55%)",
};

export const sectorAbbreviations: Record<string, string> = {
  "Technology": "XLK",
  "Healthcare": "XLV",
  "Financials": "XLF",
  "Energy": "XLE",
  "Consumer Discretionary": "XLY",
  "Consumer Staples": "XLP",
  "Industrials": "XLI",
  "Materials": "XLB",
  "Utilities": "XLU",
  "Real Estate": "XLRE",
  "Communication Services": "XLC",
};

export const tickerToSector: Record<string, string> = Object.fromEntries(
  Object.entries(sectorAbbreviations).map(([sector, ticker]) => [ticker, sector])
);

export const SECTOR_TICKERS = Object.keys(tickerToSector);

export const regimeColors: Record<string, string> = {
  "risk-on": "hsl(var(--regime-risk-on))",
  "rotation": "hsl(var(--regime-rotation))",
  "risk-off": "hsl(var(--regime-risk-off))",
  "crisis": "hsl(var(--regime-crisis))",
};

export const regimeLabels: Record<string, string> = {
  "risk-on": "Risk-On",
  "rotation": "Rotation",
  "risk-off": "Risk-Off",
  "crisis": "Crisis",
};

type PhaseStatus = "completed" | "in-progress" | "planned";

interface ProjectPhase {
  name: string;
  status: PhaseStatus;
}

export const projectStatus: { phases: ProjectPhase[] } = {
  phases: [
    { name: "Website & Presentation Layer", status: "completed" },
    { name: "Data Pipeline Architecture", status: "completed" },
    { name: "Market Data Integration", status: "completed" },
    { name: "Feature Engineering", status: "completed" },
    { name: "Rotation Detection Engine", status: "completed" },
    { name: "Regime Classification", status: "completed" },
    { name: "Historical Evaluation", status: "completed" },
    { name: "Interactive Dashboard", status: "completed" },
  ],
};

/** True when the dashboards read from the API instead of sample data. */
export const IS_LIVE_DATA = process.env.NEXT_PUBLIC_DATA_SOURCE === "api";

export const SAMPLE_DATA_DISCLAIMER =
  "This visualization uses sample data for demonstration purposes only. It does not represent actual market conditions or real analytical results.";
