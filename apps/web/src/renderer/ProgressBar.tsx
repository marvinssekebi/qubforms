import { motion } from "framer-motion";
import type { ProgressStyle } from "@qub/shared";

/**
 * Top progress bar honoring the form's percentage/proportion setting (§5.2).
 * Hidden on welcome/ending by the caller.
 */
export function ProgressBar({
  current,
  total,
  style,
}: {
  current: number;
  total: number;
  style: ProgressStyle;
}) {
  const pct = total > 0 ? Math.min(100, Math.round((current / total) * 100)) : 0;
  return (
    <div className="absolute inset-x-0 top-0 z-20">
      <div className="h-1.5 w-full bg-black/10">
        <motion.div
          className="h-full"
          style={{ background: "var(--q-answer)" }}
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.3, ease: "easeOut" }}
        />
      </div>
      <div className="px-3 py-1 text-right text-xs opacity-60" style={{ color: "var(--q-question)" }}>
        {style === "percentage" ? `${pct}% completed` : `${current} of ${total}`}
      </div>
    </div>
  );
}
