import { format, subDays, subMonths, subYears } from "date-fns";

/** Time ranges of every chart, so all charts offer the same choice. */
export const RANGE_PRESETS = ["1M", "3M", "6M", "1Y", "5Y", "10Y", "All"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

/** Inclusive "YYYY-MM-DD" bounds; a missing bound is open. */
export interface DateRange {
  from?: string;
  to?: string;
}

const PRESET_START: Record<RangePreset, (today: Date) => Date | null> = {
  "1M": (d) => subMonths(d, 1),
  "3M": (d) => subMonths(d, 3),
  "6M": (d) => subMonths(d, 6),
  "1Y": (d) => subYears(d, 1),
  "5Y": (d) => subYears(d, 5),
  "10Y": (d) => subYears(d, 10),
  All: () => null,
};

/** The range a preset stands for, counted back from today. */
export function presetRange(preset: RangePreset, today = new Date()): DateRange {
  const start = PRESET_START[preset](today);
  return start ? { from: format(start, "yyyy-MM-dd") } : {};
}

/** Ranges up to this many days come with a point per day, longer ones with one per week. */
export const MAX_DAILY_DAYS = 400;

/** Start of the longest range that still comes daily, ending today. */
export function dailyRangeStart(today = new Date()): string {
  return format(subDays(today, MAX_DAILY_DAYS - 1), "yyyy-MM-dd");
}

/** Points within the range. Empty if none fall into it, never a silent fallback. */
export function filterByRange<T extends { date: string }>(points: T[], range: DateRange): T[] {
  const { from, to } = range;
  return points.filter((p) => (!from || p.date >= from) && (!to || p.date <= to));
}
