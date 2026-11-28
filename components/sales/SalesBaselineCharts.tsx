"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { SALES_REPORT_NOV_2026 } from "@/lib/data/salesReportNov2026";

const TOOLTIP_STYLE = {
  backgroundColor: "#FFFFFF",
  borderColor: "#E2E8F0",
  borderRadius: "8px",
  fontSize: "13px",
  color: "#090F1C",
  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
};

export function MonthlyEnquiriesChart() {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <BarChart
        data={SALES_REPORT_NOV_2026.monthlyEnquiries}
        margin={{ top: 12, right: 16, left: 0, bottom: 4 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="month"
          tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 500 }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#334155" }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number) => [`${value} enquiries`, "Created"]}
        />
        <Bar dataKey="enquiries" fill="#0369A1" radius={[5, 5, 0, 0]} maxBarSize={52} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function EnquirySourceDonut() {
  const data = SALES_REPORT_NOV_2026.enquiriesBySource;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="w-48 h-48 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="count"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={78}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value: number, name: string) => [`${value} enquiries`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-3 flex-1 w-full text-sm tabular-nums">
        {data.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between border-b border-surface-divider pb-2.5 last:border-0 last:pb-0"
          >
            <div className="flex items-center gap-2.5">
              <span
                className="w-3 h-3 rounded-full flex-shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-medium text-text-primary">{item.name}</span>
            </div>
            <span className="font-bold text-text-primary">
              {item.count} ({item.pct.toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ExpectedCommissionChart() {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={SALES_REPORT_NOV_2026.expectedCommissionPipeline}
        margin={{ top: 12, right: 20, left: 0, bottom: 4 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
        <XAxis
          dataKey="bucket"
          tick={{ fontSize: 12, fill: "#1E293B", fontWeight: 500 }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 12, fill: "#334155" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v: number) => `₹${v}L`}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number) => [`₹${value.toFixed(2)} Lakh`, "Expected Net Commission"]}
        />
        <Bar dataKey="amountLakhs" radius={[5, 5, 0, 0]} maxBarSize={68}>
          <Cell fill="#15803D" />
          <Cell fill="#B45309" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FollowUpThemesChart() {
  return (
    <ResponsiveContainer width="100%" height={250}>
      <BarChart
        data={SALES_REPORT_NOV_2026.followUpThemes116}
        layout="vertical"
        margin={{ top: 4, right: 24, left: 8, bottom: 4 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
        <XAxis
          type="number"
          tick={{ fontSize: 12, fill: "#334155" }}
          axisLine={{ stroke: "#E2E8F0" }}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="theme"
          width={185}
          tick={{ fontSize: 12, fill: "#090F1C", fontWeight: 500 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip
          cursor={{ fill: "#F8FAFC" }}
          contentStyle={TOOLTIP_STYLE}
          formatter={(value: number) => [`${value} leads`, "Mentions in notes"]}
        />
        <Bar dataKey="mentions" radius={[0, 4, 4, 0]} maxBarSize={22}>
          {SALES_REPORT_NOV_2026.followUpThemes116.map((entry) => (
            <Cell
              key={entry.theme}
              fill={
                entry.theme.includes("Site visit")
                  ? "#15803D"
                  : entry.theme.includes("Not ") || entry.theme.includes("Budget")
                    ? "#B45309"
                    : "#0369A1"
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MandateTrackerDonut() {
  const data = SALES_REPORT_NOV_2026.mandateTrackerStatuses;
  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="w-44 h-44 flex-shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="rows"
              nameKey="status"
              cx="50%"
              cy="50%"
              innerRadius={46}
              outerRadius={70}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.status} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(val: number, name: string) => [`${val} rows`, name]}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2.5 flex-1 w-full text-sm tabular-nums">
        {data.map((item) => (
          <div
            key={item.status}
            className="flex items-center justify-between border-b border-surface-divider pb-2 last:border-0 last:pb-0"
          >
            <div className="flex items-center gap-2">
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-medium text-text-primary">{item.status}</span>
            </div>
            <span className="font-bold text-text-primary">{item.rows}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
