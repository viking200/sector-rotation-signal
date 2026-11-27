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
import { formatShortDate } from "@/lib/utils";

interface LineChartProps {
  data: Record<string, unknown>[];
  dataKeys: {
    key: string;
    color: string;
    name?: string;
    dashed?: boolean;
    yAxisId?: "left" | "right";
  }[];
  xAxisKey?: string;
  height?: number;
  showGrid?: boolean;
  showLegend?: boolean;
  yAxisFormatter?: (value: number) => string;
  rightYAxisFormatter?: (value: number) => string;
}

export function LineChart({
  data,
  dataKeys,
  xAxisKey = "date",
  height = 300,
  showGrid = true,
  showLegend = false,
  yAxisFormatter,
  rightYAxisFormatter,
}: LineChartProps) {
  const hasRightAxis = dataKeys.some((dk) => dk.yAxisId === "right");

  return (
    <ResponsiveContainer width="100%" height={height}>
      <RechartsLineChart
        data={data}
        margin={{ top: 5, right: hasRightAxis ? 5 : 5, left: 0, bottom: 5 }}
      >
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
          tickFormatter={(v) => (typeof v === "string" && v.includes("-") ? formatShortDate(v) : String(v))}
          interval="preserveStartEnd"
          minTickGap={40}
        />
        <YAxis
          yAxisId="left"
          stroke={chartTheme.axisColor}
          tick={{ fill: chartTheme.textColor, fontSize: chartTheme.fontSize }}
          tickLine={false}
          axisLine={false}
          tickFormatter={yAxisFormatter}
          width={45}
        />
        {hasRightAxis && (
          <YAxis
            yAxisId="right"
            orientation="right"
            stroke={chartTheme.axisColor}
            tick={{ fill: chartTheme.textColor, fontSize: chartTheme.fontSize }}
            tickLine={false}
            axisLine={false}
            tickFormatter={rightYAxisFormatter}
            width={45}
          />
        )}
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
            yAxisId={dk.yAxisId ?? "left"}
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
