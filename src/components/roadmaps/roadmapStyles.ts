import { RoadmapColor } from "@/lib/types";

interface RoadmapColorStyle {
  name: string;
  /** A bar on the timeline. */
  bar: string;
  /** The row's name cell. */
  label: string;
  /** The tinted strip behind a row's bars. */
  lane: string;
  /** Color picker swatch. */
  swatch: string;
}

export const ROADMAP_COLOR_STYLES: Record<RoadmapColor, RoadmapColorStyle> = {
  teal: {
    name: "Teal",
    bar: "bg-teal-600 text-white dark:bg-teal-500",
    label: "bg-teal-500 text-white dark:bg-teal-600",
    lane: "bg-teal-50 dark:bg-teal-950/30",
    swatch: "bg-teal-500",
  },
  cyan: {
    name: "Cyan",
    bar: "bg-cyan-600 text-white dark:bg-cyan-500",
    label: "bg-cyan-500 text-white dark:bg-cyan-600",
    lane: "bg-cyan-50 dark:bg-cyan-950/30",
    swatch: "bg-cyan-500",
  },
  pink: {
    name: "Pink",
    bar: "bg-pink-600 text-white dark:bg-pink-500",
    label: "bg-pink-500 text-white dark:bg-pink-600",
    lane: "bg-pink-50 dark:bg-pink-950/30",
    swatch: "bg-pink-500",
  },
  indigo: {
    name: "Indigo",
    bar: "bg-indigo-600 text-white dark:bg-indigo-500",
    label: "bg-indigo-500 text-white dark:bg-indigo-600",
    lane: "bg-indigo-50 dark:bg-indigo-950/30",
    swatch: "bg-indigo-500",
  },
  amber: {
    name: "Amber",
    bar: "bg-amber-500 text-amber-950 dark:bg-amber-400",
    label: "bg-amber-400 text-amber-950 dark:bg-amber-500",
    lane: "bg-amber-50 dark:bg-amber-950/30",
    swatch: "bg-amber-400",
  },
  emerald: {
    name: "Green",
    bar: "bg-emerald-600 text-white dark:bg-emerald-500",
    label: "bg-emerald-500 text-white dark:bg-emerald-600",
    lane: "bg-emerald-50 dark:bg-emerald-950/30",
    swatch: "bg-emerald-500",
  },
  rose: {
    name: "Red",
    bar: "bg-rose-600 text-white dark:bg-rose-500",
    label: "bg-rose-500 text-white dark:bg-rose-600",
    lane: "bg-rose-50 dark:bg-rose-950/30",
    swatch: "bg-rose-500",
  },
  slate: {
    name: "Gray",
    bar: "bg-slate-600 text-white dark:bg-slate-500",
    label: "bg-slate-500 text-white dark:bg-slate-600",
    lane: "bg-slate-100 dark:bg-slate-900/40",
    swatch: "bg-slate-500",
  },
};

export const ROADMAP_INPUT_CLASS =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:[color-scheme:dark]";

// `color-scheme: dark` makes the browser draw its own parts of date and month
// inputs (the calendar icon, the picker) in light colors on the dark theme.
export const ROADMAP_COMPACT_INPUT_CLASS =
  "rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:[color-scheme:dark]";

export const ROADMAP_PRIMARY_BUTTON_CLASS =
  "px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition shadow disabled:opacity-50 disabled:cursor-not-allowed";

export const ROADMAP_SECONDARY_BUTTON_CLASS =
  "px-3 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700/50";

export const ROADMAP_DANGER_BUTTON_CLASS =
  "px-3 py-2 text-sm font-medium rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition disabled:opacity-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/30";

export const ROADMAP_LABEL_CLASS =
  "block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1";

/** Unique id for a new row, bar or milestone. */
export function newRoadmapItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  // `randomUUID` is missing when the app is opened over plain http.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
