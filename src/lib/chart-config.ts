import { sectorColors, tickerToSector } from "./constants";

// Shared chart color palette for sectors
export const CHART_COLORS = [
  "hsl(199, 89%, 48%)",  // Tech blue
  "hsl(160, 60%, 45%)",  // Healthcare green
  "hsl(30, 80%, 55%)",   // Financials orange
  "hsl(0, 72%, 51%)",    // Energy red
  "hsl(280, 65%, 60%)",  // Consumer Disc purple
  "hsl(120, 40%, 50%)",  // Consumer Staples green
  "hsl(45, 70%, 50%)",   // Industrials gold
  "hsl(190, 50%, 50%)",  // Materials teal
  "hsl(210, 30%, 55%)",  // Utilities steel
  "hsl(340, 60%, 55%)",  // Real Estate pink
  "hsl(260, 50%, 55%)",  // Communication violet
];

// Chart theme for dark background
export const chartTheme = {
  background: "transparent",
  textColor: "hsl(215, 20%, 55%)",
  gridColor: "hsl(216, 34%, 17%)",
  tooltipBackground: "hsl(224, 71%, 6%)",
  tooltipBorder: "hsl(216, 34%, 20%)",
  axisColor: "hsl(216, 34%, 20%)",
  fontSize: 11,
  fontFamily: "var(--font-inter), system-ui, sans-serif",
} as const;

export function getSectorColor(sectorOrTicker: string): string {
  const sectorName = tickerToSector[sectorOrTicker] || sectorOrTicker;
  return sectorColors[sectorName] || CHART_COLORS[0];
}

export function getRegimeChartColor(regime: string): string {
  const colors: Record<string, string> = {
    "risk-on": "hsl(160, 60%, 45%)",
    "rotation": "hsl(45, 90%, 55%)",
    "risk-off": "hsl(30, 80%, 55%)",
    "crisis": "hsl(0, 72%, 51%)",
  };
  return colors[regime] || "hsl(215, 20%, 55%)";
}
