"use client";

import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  Legend,
} from "recharts";
import { chartTheme } from "@/lib/chart-config";

interface BarChartProps {
  data: Record<string, unknown>[];
  dataKey?: string;
  bars?: { key: string; color: string; name?: string }[];
  xAxisKey?: string;
  height?: number;
  colors?: string[];
  colorByValue?: boolean;
  positiveColor?: string;
  negativeColor?: string;
  showLegend?: boolean;
  yAxisFormatter?: (value: number) => string;
}

export function BarChart({
  data,
  dataKey,
  bars,
  xAxisKey = "name",
  height = 300,
  colors,
  colorByValue = false,
  positiveColor = "hsl(160, 60%, 45%)",
  negativeColor = "hsl(0, 72%, 51%)",
  showLegend = false,
  yAxisFormatter,
}: BarChartProps) {
  const singleKey = dataKey ?? bars?.[0]?.key ?? "value";

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsBarChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
        <CartesianGrid
          strokeDasharray="3 3"
          stroke={chartTheme.gridColor}
          vertical={false}
        />
        <XAxis
          dataKey={xAxisKey}
          stroke={chartTheme.axisColor}
          tick={{ fill: chartTheme.textColor, fontSize: 10 }}
          tickLine={false}
          axisLine={false}
          angle={-45}
          textAnchor="end"
          height={60}
          interval={0}
        />
        <YAxis
          stroke={chartTheme.axisColor}
          tick={{ fill: chartTheme.textColor, fontSize: chartTheme.fontSize }}
          tickLine={false}
          axisLine={false}
          tickFormatter={yAxisFormatter}
          width={45}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: chartTheme.tooltipBackground,
            border: `1px solid ${chartTheme.tooltipBorder}`,
            borderRadius: "8px",
            fontSize: chartTheme.fontSize,
            color: chartTheme.textColor,
          }}
        />
        {showLegend && (
          <Legend
            wrapperStyle={{ fontSize: chartTheme.fontSize, color: chartTheme.textColor }}
          />
        )}
        {bars && bars.length > 0 ? (
          bars.map((bar) => (
            <Bar
              key={bar.key}
              dataKey={bar.key}
              name={bar.name || bar.key}
              fill={bar.color}
              radius={[4, 4, 0, 0]}
            />
          ))
        ) : (
          <Bar dataKey={singleKey} radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => {
              let fill: string;
              if (colorByValue) {
                fill = (entry[singleKey] as number) >= 0 ? positiveColor : negativeColor;
              } else if (colors && colors[index]) {
                fill = colors[index];
              } else {
                fill = "hsl(210, 100%, 60%)";
              }
              return <Cell key={`cell-${index}`} fill={fill} />;
            })}
          </Bar>
        )}
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}
