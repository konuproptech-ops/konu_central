"use client";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { format, parseISO } from "date-fns";

interface DataPoint { date: string; leads: number; qualifiedLeads: number }

export default function LeadTrendChart({ data }: { data: DataPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={data} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
        <defs>
          <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#0369A1" stopOpacity={0.1} />
            <stop offset="100%" stopColor="#0369A1" stopOpacity={0}   />
          </linearGradient>
          <linearGradient id="gQL" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor="#15803D" stopOpacity={0.1} />
            <stop offset="100%" stopColor="#15803D" stopOpacity={0}   />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
        <XAxis
          dataKey="date"
          tickFormatter={(v) => { try { return format(parseISO(v), "d MMM"); } catch { return v; } }}
          tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} interval={5}
        />
        <YAxis tick={{ fontSize: 10, fill: "#94A3B8" }} tickLine={false} axisLine={false} />
        <Tooltip
          formatter={(v: number, name: string) => [v.toLocaleString(), name === "leads" ? "New Leads" : "Qualified Leads"]}
          labelFormatter={(l) => { try { return format(parseISO(l), "d MMM yyyy"); } catch { return l; } }}
          contentStyle={{ fontSize: 11, borderRadius: 6, border: "1px solid #E2E8F0", boxShadow: "0 1px 8px rgba(0,0,0,0.06)" }}
        />
        <Legend iconType="circle" iconSize={6} wrapperStyle={{ fontSize: 11, color: "#64748B" }} />
        <Area type="monotone" dataKey="leads"          stroke="#0369A1" strokeWidth={1.5} fill="url(#gLeads)" name="New Leads"       />
        <Area type="monotone" dataKey="qualifiedLeads" stroke="#15803D" strokeWidth={1.5} fill="url(#gQL)"    name="Qualified Leads" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
