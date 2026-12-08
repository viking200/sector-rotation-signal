import { regimeColors, sectorColors, tickerToSector } from "./constants";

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

// Theme-aware series colors. CSS variables resolve in the browser, so charts
// follow the active theme without a re-render.
export const SERIES_COLORS = {
  primary: "hsl(var(--chart-1))",
  positive: "hsl(var(--positive))",
  negative: "hsl(var(--risk))",
  amber: "hsl(var(--chart-3))",
  violet: "hsl(var(--chart-4))",
  rose: "hsl(var(--chart-5))",
} as const;

export const chartTheme = {
  background: "transparent",
  textColor: "hsl(var(--chart-text))",
  gridColor: "hsl(var(--chart-grid))",
  tooltipBackground: "hsl(var(--popover))",
  tooltipBorder: "hsl(var(--border))",
  tooltipText: "hsl(var(--popover-foreground))",
  axisColor: "hsl(var(--chart-axis))",
  cursorFill: "hsl(var(--muted-foreground) / 0.1)",
  animationMs: 300,
  fontSize: 11,
  fontFamily: "var(--font-inter), system-ui, sans-serif",
} as const;

export const tooltipProps = {
  contentStyle: {
    backgroundColor: chartTheme.tooltipBackground,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "8px",
    fontSize: chartTheme.fontSize,
    color: chartTheme.tooltipText,
  },
  labelStyle: { color: chartTheme.tooltipText },
  animationDuration: 150,
};

export function getSectorColor(sectorOrTicker: string): string {
  const sectorName = tickerToSector[sectorOrTicker] || sectorOrTicker;
  return sectorColors[sectorName] || CHART_COLORS[0];
}

export function getRegimeChartColor(regime: string): string {
  return regimeColors[regime] || chartTheme.textColor;
}
