"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { formatINR } from "@/lib/utils";

interface Props { data: Array<{ reason: string; count: number; value: number }> }

export default function LossReasonsChart({ data }: Props) {
  const sorted = [...data].sort((a, b) => b.count - a.count);
  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={sorted} layout="vertical" margin={{ top: 0, right: 60, left: 0, bottom: 0 }} barSize={16}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="reason" tick={{ fontSize: 10, fill: "#64748B" }} tickLine={false} axisLine={false} width={120} />
        <Tooltip
          formatter={(v: number, _: string, item: { payload?: { value?: number; reason?: string } }) => [
            `${v} deals · ${formatINR(item?.payload?.value ?? 0, true)}`,
            item?.payload?.reason ?? "",
          ]}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
        />
        <Bar dataKey="count" radius={[0, 3, 3, 0]}>
          {sorted.map((entry, i) => (
            <Cell key={i} fill={entry.reason === "Missing reason" ? "#B91C1C" : "#0369A1"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
