import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function fmtNum(val, decimals = 3) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return "—";
  return Number(val).toFixed(decimals);
}

export function fmtPValue(p) {
  if (p === null || p === undefined || Number.isNaN(Number(p))) return "—";
  const num = Number(p);
  if (num < 0.0001) return num.toExponential(1);
  if (num < 0.001) return num.toFixed(4);
  return num.toFixed(3);
}

export function fmtBytes(bytes) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let i = 0;
  let val = bytes;
  while (val >= 1024 && i < units.length - 1) {
    val /= 1024;
    i += 1;
  }
  return `${val.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}
