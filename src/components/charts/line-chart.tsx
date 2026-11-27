"use client";

import {
  LineChart as RechartsLineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { chartTheme } from "@/lib/chart-config";

interface LineChartProps {
  data: Record<string, unknown>[];
  dataKeys: { key: string; color: string; name?: string; dashed?: boolean }[];
  xAxisKey?: string;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  yAxisFormatter?: (value: number) => string;
}

export function LineChart({
  data,
  dataKeys,
  xAxisKey = "date",
  height = 300,
  showGrid = true,
  showLegend = false,
  yAxisFormatter,
}: LineChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsLineChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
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
          <Line
            key={dk.key}
            type="monotone"
            dataKey={dk.key}
            name={dk.name || dk.key}
            stroke={dk.color}
            strokeWidth={2}
            strokeDasharray={dk.dashed ? "5 5" : undefined}
            dot={false}
            activeDot={{ r: 4, fill: dk.color }}
          />
        ))}
      </RechartsLineChart>
    </ResponsiveContainer>
  );
}
