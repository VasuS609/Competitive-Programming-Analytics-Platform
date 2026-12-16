"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "framer-motion";
import { Children, useEffect, type ReactNode } from "react";
import { cn } from "../lib/cn";
import TrendBadge from "./TrendBadge";

const format = new Intl.NumberFormat("en-US");

export function CountUp({ value }: { value: number }) {
  const reduced = useReducedMotion();
  const count = useMotionValue(0);
  const display = useTransform(count, (n) => format.format(Math.round(n)));

  useEffect(() => {
    if (reduced) return;
    const animation = animate(count, value, { duration: 0.5, ease: "easeOut" });
    return () => animation.stop();
  }, [count, reduced, value]);

  return (
    <>
      <span className="sr-only">{format.format(value)}</span>
      <motion.span aria-hidden>{reduced ? format.format(value) : display}</motion.span>
    </>
  );
}

export function KpiGrid({ children }: { children: ReactNode }) {
  const count = Children.count(children);
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={cn(
        "grid grid-cols-2 gap-4 sm:grid-cols-3",
        count === 3 && "max-sm:[&>div:last-of-type]:col-span-2",
        count === 4 && "sm:grid-cols-2 lg:grid-cols-4",
        count === 6 && "lg:grid-cols-6",
      )}
      initial={reduced ? false : "hidden"}
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: reduced ? 0 : 0.05 } } }}
    >
      {children}
    </motion.div>
  );
}

type KpiProps = { loading: true } | {
  label: string;
  value: number | string;
  loading?: false;
  trend?: { delta: number; label: string };
  sparkline?: ReactNode;
};

export default function StatTile(props: KpiProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className="analytics-card min-w-0 p-4 tabular-nums"
      variants={reduced ? undefined : { hidden: { opacity: 0, y: 10 }, visible: { opacity: 1, y: 0 } }}
      aria-busy={props.loading}
    >
      {props.loading ? (
        <div className="motion-safe:animate-pulse">
          <div className="h-4 w-14 rounded bg-zinc-100" />
          <div className="mt-1 h-8 w-3/4 rounded-lg bg-zinc-100" />
        </div>
      ) : (
        <>
          <div className="text-xs font-medium text-zinc-600">{props.label}</div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <strong className="min-w-0 text-xl leading-8 tracking-tight sm:text-2xl">
              {typeof props.value === "number" ? (
                <CountUp value={props.value} />
              ) : (
                <span className="block text-base leading-snug break-words"
                  data-rank={props.label === "Rank" ? props.value.toLowerCase() : undefined}>{props.value}</span>
              )}
            </strong>
            {props.sparkline}
          </div>
          {props.trend && <TrendBadge {...props.trend} />}
        </>
      )}
    </motion.div>
  );
}
