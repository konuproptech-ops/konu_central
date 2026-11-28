"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { formatINR } from "@/lib/utils";

const COLORS = ["#15803D", "#0369A1", "#B45309", "#B91C1C"];

interface Props { data: Array<{ label: string; value: number; amount: number }> }

export default function PipelineAgeingChart({ data }: Props) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 70, left: 0, bottom: 0 }} barSize={18}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <YAxis type="category" dataKey="label" tick={{ fontSize: 10, fill: "#64748B" }} tickLine={false} axisLine={false} width={72} />
        <Tooltip
          formatter={(v: number, _: string, item: { payload?: { amount?: number } }) => [
            `${v} deals · ${formatINR(item?.payload?.amount ?? 0, true)}`,
            "Open Deals",
          ]}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
        />
        <Bar dataKey="value" radius={[0, 3, 3, 0]}>
          {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
