"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";

type Props<T extends string | number> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T) => void;
};

export default function SegmentedControl<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  const id = useId();
  const reduced = useReducedMotion();
  return (
    <div className="segments" role="group" aria-label={label}>
      {options.map(option => (
        <button key={option.value} type="button" aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}>
          {option.value === value && (
            <motion.span className="segment-pill" layoutId={reduced ? undefined : id}
              transition={{ duration: 0.2, ease: "easeOut" }} />
          )}
          {option.label}
        </button>
      ))}
    </div>
  );
}
