"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
} from "recharts";
import { HISTORICAL_BASELINE } from "@/lib/data/historicalBaseline";

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E2E8F0",
  borderRadius: "8px",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
};

export function SocialViewsChart() {
  const data = HISTORICAL_BASELINE.socialPerformance.matchedWindowDays1to23.map((row) => ({
    window: row.window,
    Instagram: row.instagramViews,
    Facebook: row.facebookViews,
  }));

  return (
    <ResponsiveContainer width="100%" height={235}>
      <BarChart data={data} margin={{ top: 10, right: 12, left: 4, bottom: 4 }} barGap={6}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="window"
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${Math.round(v / 1000)}K` : String(v))}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number, name: string) => [value.toLocaleString("en-IN"), `${name} views`]}
        />
        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
        <Bar dataKey="Instagram" fill="#0369A1" radius={[4, 4, 0, 0]} maxBarSize={44} />
        <Bar dataKey="Facebook" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function PropertyCplChart() {
  const data = HISTORICAL_BASELINE.propertyCampaigns
    .filter((c) => c.costPerLead != null)
    .map((c) => ({
      name: c.campaign
        .replace(" (Sep)", " · Sep")
        .replace(" (lead form)", "")
        .replace("Hitendra ", ""),
      costPerLead: Number(c.costPerLead),
      leads: c.leads ?? 0,
    }));

  return (
    <ResponsiveContainer width="100%" height={235}>
      <BarChart data={data} layout="vertical" margin={{ top: 6, right: 24, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
          tickFormatter={(v: number) => `₹${v}`}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={150}
          tick={{ fontSize: 11, fill: "#334155" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number) => [`₹${value.toFixed(2)}`, "Cost Per Lead"]}
        />
        <Bar dataKey="costPerLead" radius={[0, 4, 4, 0]} maxBarSize={26}>
          {data.map((entry) => (
            <Cell
              key={entry.name}
              fill={
                entry.costPerLead <= 195
                  ? "#15803D"
                  : entry.costPerLead <= 305
                    ? "#B45309"
                    : "#B91C1C"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ImageVsVideoCplChart() {
  const data = HISTORICAL_BASELINE.imageVsVideoSummary.map((row) => ({
    project: row.project,
    "Static Image": row.imageCpl,
    Video: row.videoCpl,
  }));

  return (
    <ResponsiveContainer width="100%" height={210}>
      <BarChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }} barGap={8}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="project"
          tick={{ fontSize: 11, fill: "#334155" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => `₹${v}`}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number, name: string) => [`₹${value}`, `${name} Cost Per Lead`]}
        />
        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
        <Bar dataKey="Static Image" fill="#15803D" radius={[4, 4, 0, 0]} maxBarSize={44} />
        <Bar dataKey="Video" fill="#B91C1C" radius={[4, 4, 0, 0]} maxBarSize={44} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SalesPipelineDonut() {
  const { active, onHold, closed } = HISTORICAL_BASELINE.salesPipelineNov24;
  const data = [
    { name: "Active Follow-up", value: active, color: "#0369A1" },
    { name: "On Hold", value: onHold, color: "#B45309" },
    { name: "Deals Closed", value: closed, color: "#15803D" },
  ];

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="w-44 h-44 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val: number, name: string) => [`${val} leads`, name]} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2.5 flex-1 w-full text-xs tabular-nums">
        {data.map((item) => (
          <div key={item.name} className="flex items-center justify-between border-b border-surface-divider pb-2 last:border-0 last:pb-0">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-text-secondary">{item.name}</span>
            </div>
            <span className="font-semibold text-text-primary">
              {item.value} ({((item.value / 32) * 100).toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function VideoRetentionChart() {
  const data = HISTORICAL_BASELINE.videoAttentionOct22
    .slice(0, 8)
    .map((v) => ({
      name: v.video.replace(" awareness AD Video", " (Awareness)").replace(" Awareness Ad video", " (Awareness)"),
      "Watched 50%": Number(((v.watchedHalf / v.started) * 100).toFixed(1)),
      "Completed 100%": Number(((v.watchedEnd / v.started) * 100).toFixed(1)),
    }));

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ top: 6, right: 20, left: 10, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
          tickFormatter={(v: number) => `${v}%`}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={175}
          tick={{ fontSize: 11, fill: "#334155" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number, name: string) => [`${value}% of video starts`, name]}
        />
        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
        <Bar dataKey="Watched 50%" fill="#0369A1" radius={[0, 4, 4, 0]} maxBarSize={14} />
        <Bar dataKey="Completed 100%" fill="#15803D" radius={[0, 4, 4, 0]} maxBarSize={14} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function ColdWarmFunnelChart() {
  const data = HISTORICAL_BASELINE.coldWarmCallsOct19.map((r) => ({
    campaign: r.campaign.replace("Hitendra Mango Leaf Villas", "Hitendra Villas").replace(" plots", ""),
    Leads: r.leads,
    "Warm Leads": r.warmLeads,
    "Site Visits": r.siteVisits,
  }));

  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart data={data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }} barGap={4}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="campaign"
          tick={{ fontSize: 11, fill: "#334155" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#64748B" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip cursor={{ fill: "#F8FAFC" }} contentStyle={TOOLTIP_STYLE} />
        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
        <Bar dataKey="Leads" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={32} />
        <Bar dataKey="Warm Leads" fill="#0369A1" radius={[4, 4, 0, 0]} maxBarSize={32} />
        <Bar dataKey="Site Visits" fill="#15803D" radius={[4, 4, 0, 0]} maxBarSize={32} />
      </BarChart>
    </ResponsiveContainer>
  );
}
