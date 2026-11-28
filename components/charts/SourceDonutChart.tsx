"use client";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";

const COLORS = ["#0369A1", "#0F1C3F", "#6366F1", "#15803D", "#B45309", "#94A3B8"];

interface Props { data: Array<{ platform: string; leads: number }> }

export default function SourceDonutChart({ data }: Props) {
  const total = data.reduce((s, d) => s + d.leads, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="flex-shrink-0">
        <ResponsiveContainer width={120} height={120}>
          <PieChart>
            <Pie data={data} dataKey="leads" nameKey="platform"
              cx="50%" cy="50%" innerRadius={38} outerRadius={56} paddingAngle={2}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip
              formatter={(v: number, name: string) => [`${((v / total) * 100).toFixed(0)}% · ${v}`, name]}
              contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="flex-1 space-y-1.5 min-w-0">
        {data.map((d, i) => (
          <div key={d.platform} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
              <span className="text-xs text-text-secondary truncate">{d.platform}</span>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-xs font-medium text-text-primary">{d.leads}</span>
              <span className="text-2xs text-text-tertiary w-8 text-right">
                {total > 0 ? `${((d.leads / total) * 100).toFixed(0)}%` : "—"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
