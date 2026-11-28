"use client";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { formatINR } from "@/lib/utils";
import type { ForecastPoint } from "@/types";

export default function SalesForecastChart({ data }: { data: ForecastPoint[] }) {
  if (!data.length) {
    return (
      <div className="h-[200px] flex items-center justify-center text-xs text-text-tertiary border border-dashed border-surface-border rounded">
        No frozen forecast snapshots available yet.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={data} margin={{ top: 6, right: 6, left: -12, bottom: 0 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <YAxis tickFormatter={(v) => formatINR(v, true)} tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <Tooltip
          formatter={(v: number, name: string) => [formatINR(v, true), name]}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0" }}
        />
        <Legend iconType="circle" iconSize={6} wrapperStyle={{ fontSize: 11, color: "#64748B" }} />
        <Bar dataKey="frozenForecast" name="Frozen Forecast (1st)" fill="#94A3B8" radius={[3, 3, 0, 0]} barSize={16} />
        <Bar dataKey="actualBookings" name="Actual Bookings (S-08)" fill="#0369A1" radius={[3, 3, 0, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}
