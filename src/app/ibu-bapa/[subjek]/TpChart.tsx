"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function TpChart({ points }: { points: { label: string; tp: number }[] }) {
  return (
    <div
      className="h-56 w-full"
      role="img"
      aria-label={`Graf TP: ${points.map((p) => `${p.label} TP${p.tp}`).join(", ")}`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 10, right: 16, bottom: 0, left: -20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
          <YAxis domain={[1, 6]} ticks={[1, 2, 3, 4, 5, 6]} allowDecimals={false} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => [`TP${value}`, "Tahap"]} />
          <Line
            type="monotone"
            dataKey="tp"
            stroke="#047857"
            strokeWidth={3}
            dot={{ r: 5 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
