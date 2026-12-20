import type { LandingChartProps } from "@tbe/interface";
import {
  Bar,
  BarChart,
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";

export default function LandingChart({
  stat,
  animateChart,
}: LandingChartProps) {
  const axes = (
    <>
      <XAxis dataKey="x" tick={{ fill: "var(--course-muted)", fontSize: 12 }} />
      <YAxis width={48} tick={{ fill: "var(--course-muted)", fontSize: 12 }} />
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={180}>
      {stat.chart === "BAR" ? (
        <BarChart data={stat.series} accessibilityLayer={false}>
          {axes}
          <Bar
            dataKey="y"
            fill="var(--course-primary)"
            isAnimationActive={animateChart}
          />
        </BarChart>
      ) : (
        <LineChart data={stat.series} accessibilityLayer={false}>
          {axes}
          <Line
            dataKey="y"
            stroke="var(--course-primary)"
            strokeWidth={3}
            isAnimationActive={animateChart}
          />
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}
