import React, { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

export function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-200/90 bg-white shadow-card",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children }) {
  return <div className={cn("px-5 pt-5 pb-3", className)}>{children}</div>;
}

export function CardTitle({ className, children }) {
  return <h3 className={cn("text-sm font-semibold tracking-tight text-navy", className)}>{children}</h3>;
}

export function CardDescription({ className, children }) {
  return <p className={cn("mt-0.5 text-xs text-slate-500 leading-relaxed", className)}>{children}</p>;
}

export function CardContent({ className, children }) {
  return <div className={cn("px-5 pb-5", className)}>{children}</div>;
}

const BADGE_VARIANTS = {
  neutral: "bg-slate-100 text-slate-700 border-slate-200",
  teal: "bg-teal-50 text-teal-800 border-teal-200",
  amber: "bg-amber-50 text-amber-800 border-amber-200",
  red: "bg-red-50 text-red-800 border-red-200",
  navy: "bg-slate-900 text-white border-slate-900",
};

export function Badge({ variant = "neutral", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight",
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}

const BUTTON_VARIANTS = {
  primary: "bg-navy text-white hover:bg-navy-700 shadow-sm",
  teal: "bg-teal text-white hover:bg-teal-600 shadow-sm",
  outline: "border border-slate-200 bg-white text-navy hover:bg-slate-50",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-navy",
};

export function Button({ variant = "primary", size = "md", className, children, ...props }) {
  const sizes = {
    sm: "h-8 px-3 text-xs",
    md: "h-9 px-4 text-sm",
    lg: "h-10 px-5 text-sm",
  };
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-teal/30 disabled:pointer-events-none disabled:opacity-50",
        BUTTON_VARIANTS[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function AnimatedCounter({ value, decimals = 0, prefix = "", suffix = "", duration = 0.65 }) {
  const shouldReduce = useReducedMotion();
  const [display, setDisplay] = useState(shouldReduce ? value : 0);
  const prevRef = useRef(0);

  useEffect(() => {
    const target = Number(value);
    if (Number.isNaN(target)) return;
    if (shouldReduce) {
      setDisplay(target);
      return;
    }
    const startVal = prevRef.current;
    const startTime = performance.now();
    let frameId;
    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / (duration * 1000));
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startVal + (target - startVal) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration, shouldReduce]);

  return (
    <span className="tabular-nums">
      {prefix}
      {Number(display).toFixed(decimals)}
      {suffix}
    </span>
  );
}

export function PageHeader({ objective, title, description, right }) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {objective && (
          <div className="mb-2">
            <Badge variant="teal">{objective}</Badge>
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-navy">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-slate-600">{description}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}

export function Callout({ tone = "info", title, children, className }) {
  const tones = {
    info: "border-slate-200 bg-slate-50/80 text-slate-700",
    teal: "border-teal-200 bg-teal-50/60 text-teal-950",
    amber: "border-amber-200 bg-amber-50/70 text-amber-950",
    red: "border-red-200 bg-red-50/70 text-red-950",
  };
  return (
    <div className={cn("rounded-lg border px-4 py-3 text-xs leading-relaxed", tones[tone], className)}>
      {title && <p className="mb-1 font-semibold">{title}</p>}
      <div>{children}</div>
    </div>
  );
}

export function SkeletonBlock({ className }) {
  return <div className={cn("animate-pulse rounded-lg bg-slate-200/70", className)} />;
}

export function PageLoading({ title = "Loading research data..." }) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <SkeletonBlock className="h-5 w-36" />
        <SkeletonBlock className="h-8 w-80" />
        <SkeletonBlock className="h-4 w-full max-w-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <SkeletonBlock key={i} className="h-24" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SkeletonBlock className="h-72" />
        <SkeletonBlock className="h-72" />
      </div>
      <p className="text-xs text-slate-400">{title}</p>
    </div>
  );
}

export function SegmentedTabs({ options, value, onChange, className }) {
  return (
    <div className={cn("inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-100/80 p-0.5", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150",
              active ? "bg-white text-navy shadow-sm" : "text-slate-600 hover:text-navy"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function StaggerGrid({ children, className }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
