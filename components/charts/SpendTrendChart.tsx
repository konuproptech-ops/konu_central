"use client";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, parseISO } from "date-fns";
import { formatINR } from "@/lib/utils";
import type { TrendPoint } from "@/types";

interface Props { data: TrendPoint[]; color?: string }

export default function SpendTrendChart({ data, color = "#0369A1" }: Props) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <LineChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(v) => { try { return format(parseISO(v), "d MMM"); } catch { return v; } }}
          tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} interval={6}
        />
        <YAxis tickFormatter={(v) => formatINR(v, true)} tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <Tooltip
          formatter={(v: number) => [formatINR(v), "Spend"]}
          labelFormatter={(l) => { try { return format(parseISO(l), "d MMM yyyy"); } catch { return l; } }}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
        />
        <Line type="monotone" dataKey="value" stroke={color} strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
