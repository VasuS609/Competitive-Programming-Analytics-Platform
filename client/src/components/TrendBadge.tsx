import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "../lib/cn";

export default function TrendBadge({ delta, label }: { delta: number; label: string }) {
  const Icon = delta > 0 ? ArrowUpRight : delta < 0 ? ArrowDownRight : Minus;

  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium tabular-nums",
      delta > 0 && "bg-emerald-50 text-emerald-800",
      delta < 0 && "bg-rose-50 text-rose-800",
      delta === 0 && "bg-zinc-100 text-zinc-700",
    )}>
      <Icon size={14} aria-hidden />
      {delta.toLocaleString("en-US", { signDisplay: "exceptZero", maximumFractionDigits: 2 })} {label}
    </span>
  );
}
