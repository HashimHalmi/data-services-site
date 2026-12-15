import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { fmt } from "../lib/data";

const COLORS = ["#00463c", "#ff6f59", "#2f8f7d", "#f2b134", "#6c8ea0", "#a3c9a8"];

export function ResultChart({ kind, data }: { kind: "bar" | "line" | "pie" | "none"; data: { label: string; value: number }[] }) {
  if (kind === "none" || data.length < 2) return null;
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        {kind === "pie" && data.length <= 6 ? (
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="label" outerRadius="80%" label={(e: any) => e.label}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={(v: number) => fmt(v)} />
          </PieChart>
        ) : kind === "line" ? (
          <LineChart data={data} margin={{ left: 8, right: 16, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e1e8e4" />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} />
            <YAxis tickFormatter={(v) => fmt(v)} tick={{ fontSize: 12 }} width={70} />
            <Tooltip formatter={(v: number) => fmt(v)} />
            <Line dataKey="value" stroke="#00463c" strokeWidth={2.5} dot={false} />
          </LineChart>
        ) : (
          <BarChart data={data} margin={{ left: 8, right: 16, top: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e1e8e4" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 12 }} interval="preserveStartEnd" />
            <YAxis tickFormatter={(v) => fmt(v)} tick={{ fontSize: 12 }} width={70} />
            <Tooltip formatter={(v: number) => fmt(v)} />
            <Bar dataKey="value" fill="#00463c" radius={[4, 4, 0, 0]} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
