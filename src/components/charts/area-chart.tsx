"use client";

import {
  AreaChart as RechartsAreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { chartTheme } from "@/lib/chart-config";

interface AreaChartProps {
  data: Record<string, unknown>[];
  dataKeys: { key: string; color: string; name?: string }[];
  xAxisKey?: string;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  yAxisFormatter?: (value: number) => string;
}

export function AreaChart({
  data,
  dataKeys,
  xAxisKey = "date",
  height = 300,
  showGrid = true,
  showLegend = false,
  yAxisFormatter,
}: AreaChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsAreaChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
        {showGrid && (
          <CartesianGrid
            strokeDasharray="3 3"
            stroke={chartTheme.gridColor}
            vertical={false}
          />
        )}
        <XAxis
          dataKey={xAxisKey}
          stroke={chartTheme.axisColor}
          tick={{ fill: chartTheme.textColor, fontSize: chartTheme.fontSize }}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => {
            if (typeof v === "string" && v.includes("-")) {
              const d = new Date(v);
              return `${d.getMonth() + 1}/${d.getDate()}`;
            }
            return v;
          }}
          interval="preserveStartEnd"
          minTickGap={40}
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
        {dataKeys.map((dk) => (
          <Area
            key={dk.key}
            type="monotone"
            dataKey={dk.key}
            name={dk.name || dk.key}
            stroke={dk.color}
            fill={dk.color}
            fillOpacity={0.1}
            strokeWidth={2}
          />
        ))}
      </RechartsAreaChart>
    </ResponsiveContainer>
  );
}
