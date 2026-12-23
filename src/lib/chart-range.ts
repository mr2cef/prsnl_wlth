import {
  differenceInCalendarDays,
  format,
  parseISO,
  startOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";

/** Time ranges of every chart, so all charts offer the same choice. */
export const MAIN_PRESETS = ["7D", "3M", "1Y", "5Y", "All"] as const;
/** Less common ranges, behind the menu of the RangePicker. */
export const MORE_PRESETS = ["1M", "6M", "YTD", "10Y"] as const;
export type RangePreset = (typeof MAIN_PRESETS)[number] | (typeof MORE_PRESETS)[number];

/** Inclusive "YYYY-MM-DD" bounds; a missing bound is open. */
export interface DateRange {
  from?: string;
  to?: string;
}

const PRESET_START: Record<RangePreset, (today: Date) => Date | null> = {
  "7D": (d) => subDays(d, 7),
  "1M": (d) => subMonths(d, 1),
  "3M": (d) => subMonths(d, 3),
  "6M": (d) => subMonths(d, 6),
  // The last close of the old year is where the new one starts
  YTD: (d) => subDays(startOfYear(d), 1),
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

/** Points within the range. Empty if none fall into it, never a silent fallback. */
export function filterByRange<T extends { date: string }>(points: T[], range: DateRange): T[] {
  const { from, to } = range;
  return points.filter((p) => (!from || p.date >= from) && (!to || p.date <= to));
}

/** Above this many days, axis labels name month and year instead of the day. */
const MAX_DAY_LABELS = 190;

/** Formats the dates on the time axis of a chart, as detailed as its points allow. */
export function dateTickFormatter(points: { date: string }[]): (date: string) => string {
  const [first, last] = [points[0], points.at(-1)];
  const days =
    first && last ? differenceInCalendarDays(parseISO(last.date), parseISO(first.date)) : 0;
  const pattern = days <= MAX_DAY_LABELS ? "MMM dd" : "MMM yy";
  return (date) => format(parseISO(date), pattern);
}
