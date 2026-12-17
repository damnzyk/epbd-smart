const COLORS = [
  "",
  "bg-red-100 text-red-900",
  "bg-orange-100 text-orange-900",
  "bg-amber-100 text-amber-900",
  "bg-lime-100 text-lime-900",
  "bg-emerald-100 text-emerald-900",
  "bg-teal-100 text-teal-900",
];

export function TpBadge({ tp, size = "md" }: { tp: number | null; size?: "md" | "xl" }) {
  const sizing = size === "xl" ? "px-5 py-3 text-4xl" : "px-3 py-1 text-lg";
  if (tp === null) return <span className={`rounded-lg bg-slate-100 font-bold text-slate-500 ${sizing}`}>-</span>;
  return <span className={`rounded-lg font-bold ${COLORS[tp]} ${sizing}`}>TP{tp}</span>;
}
