"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { formatINR } from "@/lib/utils";

const COLORS = ["#0369A1", "#0F1C3F", "#6366F1", "#15803D", "#94A3B8"];

interface Props { data: Array<{ platform: string; spend: number; leads: number; ql: number }> }

export default function SpendByPlatformChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }} barSize={24}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
        <XAxis dataKey="platform" tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={(v) => formatINR(v, true)} tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <Tooltip
          formatter={(v: number) => [formatINR(v), "Spend"]}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
        />
        <Bar dataKey="spend" radius={[3, 3, 0, 0]}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
