"use client";

import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";

import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { formatInr } from "@/lib/money";

const config = {
  revenue: { label: "Sales", color: "var(--color-primary)" },
} satisfies ChartConfig;

type Day = { key: string; label: string; revenue: number; orders: number };

/** Daily sales as a bar chart (shadcn Chart on Recharts). Amounts are integer paise. */
export function SalesChart({ days }: { days: Day[] }) {
  const total = days.reduce((n, d) => n + d.revenue, 0);
  return (
    <div className="relative">
      {total === 0 && (
        <p className="pointer-events-none absolute inset-x-0 top-1/3 z-10 text-center type-label-lg text-muted-foreground">
          No sales in this period yet
        </p>
      )}
      <ChartContainer
        config={config}
        className="aspect-auto h-56 w-full"
        role="img"
        aria-label={`Daily sales, last ${days.length} days. Total ${formatInr(total)}.`}
      >
        <BarChart data={days} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval="preserveStartEnd"
            minTickGap={24}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                indicator="dot"
                labelFormatter={(_, payload) =>
                  payload?.[0]?.payload?.label ?? ""
                }
                formatter={(value, _name, item) => (
                  <div className="flex w-full items-center justify-between gap-6">
                    <span className="text-muted-foreground">
                      {(item.payload as Day).orders} order
                      {(item.payload as Day).orders === 1 ? "" : "s"}
                    </span>
                    <span className="font-mono font-medium tabular-nums text-foreground">
                      {formatInr(Number(value))}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Bar
            dataKey="revenue"
            fill="var(--color-revenue)"
            radius={[6, 6, 2, 2]}
            maxBarSize={28}
          />
        </BarChart>
      </ChartContainer>
    </div>
  );
}
