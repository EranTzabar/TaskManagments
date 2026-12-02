import { RoadmapResolution } from "./types";

/**
 * Roadmap dates are plain calendar days. Internally they are handled as a
 * "day number" (whole days since 1970-01-01, UTC) so no time zone can shift them.
 */

const MS_PER_DAY = 86_400_000;
const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseDay(value: unknown): number | null {
  if (typeof value !== "string") {
    return null;
  }

  const match = DAY_PATTERN.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const dayOfMonth = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== dayOfMonth
  ) {
    return null;
  }

  return Math.round(date.getTime() / MS_PER_DAY);
}

export function formatDay(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

function toDate(day: number): Date {
  return new Date(day * MS_PER_DAY);
}

/** Months since year 0, so consecutive months are consecutive integers. */
export function monthIndexOf(day: number): number {
  const date = toDate(day);
  return date.getUTCFullYear() * 12 + date.getUTCMonth();
}

export function monthIndexToDay(monthIndex: number): number {
  const year = Math.floor(monthIndex / 12);
  const month = monthIndex - year * 12;
  return Math.round(Date.UTC(year, month, 1) / MS_PER_DAY);
}

export function monthStartOf(day: number): number {
  return monthIndexToDay(monthIndexOf(day));
}

export function monthEndOf(day: number): number {
  return monthIndexToDay(monthIndexOf(day) + 1) - 1;
}

export function countMonths(startDay: number, endDay: number): number {
  return monthIndexOf(endDay) - monthIndexOf(startDay) + 1;
}

/** `YYYY-MM-DD` -> `YYYY-MM`, the value format of `<input type="month">`. */
export function toMonthInputValue(day: string): string {
  return day.slice(0, 7);
}

export function todayDay(): number {
  const now = new Date();
  return Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / MS_PER_DAY);
}

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const MONTH_YEAR_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const WEEKDAY_LABEL = new Intl.DateTimeFormat("en-US", { weekday: "narrow", timeZone: "UTC" });
const SHORT_DATE_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const FULL_DATE_LABEL = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

export function formatShortDate(day: number): string {
  return SHORT_DATE_LABEL.format(toDate(day));
}

export function formatFullDate(day: number): string {
  return FULL_DATE_LABEL.format(toDate(day));
}

export interface TimelineColumn {
  key: string;
  /** First day covered by the column. */
  startDay: number;
  /** Number of days the column covers (1 in day view, 28-31 in month view). */
  length: number;
  label: string;
  subLabel?: string;
  groupKey: string;
  groupLabel: string;
}

export interface TimelineGroup {
  key: string;
  label: string;
  span: number;
}

/** All columns are drawn with equal width, whatever number of days they cover. */
export function buildColumns(
  resolution: RoadmapResolution,
  startDay: number,
  endDay: number
): TimelineColumn[] {
  const columns: TimelineColumn[] = [];

  if (endDay < startDay) {
    return columns;
  }

  if (resolution === "days") {
    for (let day = startDay; day <= endDay; day += 1) {
      const date = toDate(day);
      columns.push({
        key: `d${day}`,
        startDay: day,
        length: 1,
        label: String(date.getUTCDate()),
        subLabel: WEEKDAY_LABEL.format(date),
        groupKey: `m${monthIndexOf(day)}`,
        groupLabel: MONTH_YEAR_LABEL.format(date),
      });
    }
    return columns;
  }

  const lastMonth = monthIndexOf(endDay);
  for (let monthIndex = monthIndexOf(startDay); monthIndex <= lastMonth; monthIndex += 1) {
    const first = monthIndexToDay(monthIndex);
    const date = toDate(first);
    columns.push({
      key: `m${monthIndex}`,
      startDay: first,
      length: monthIndexToDay(monthIndex + 1) - first,
      label: MONTH_LABEL.format(date).toUpperCase(),
      groupKey: `y${date.getUTCFullYear()}`,
      groupLabel: String(date.getUTCFullYear()),
    });
  }

  return columns;
}

export function groupColumns(columns: TimelineColumn[]): TimelineGroup[] {
  const groups: TimelineGroup[] = [];

  for (const column of columns) {
    const last = groups[groups.length - 1];
    if (last && last.key === column.groupKey) {
      last.span += 1;
    } else {
      groups.push({ key: column.groupKey, label: column.groupLabel, span: 1 });
    }
  }

  return groups;
}

/**
 * Horizontal position (0..1) of the start of `day` on the timeline.
 * Pass `day + 1` to get the position of the end of an inclusive day.
 */
export function dayToFraction(day: number, columns: TimelineColumn[]): number {
  const count = columns.length;
  if (count === 0) {
    return 0;
  }

  const firstDay = columns[0].startDay;
  const last = columns[count - 1];
  if (day <= firstDay) {
    return 0;
  }
  if (day >= last.startDay + last.length) {
    return 1;
  }

  let low = 0;
  let high = count - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (columns[middle].startDay <= day) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }

  const column = columns[low];
  return (low + (day - column.startDay) / column.length) / count;
}

/** The day found at horizontal position `fraction` (0..1) of the timeline. */
export function fractionToDay(fraction: number, columns: TimelineColumn[]): number {
  const count = columns.length;
  if (count === 0) {
    return 0;
  }

  const scaled = Math.min(Math.max(fraction, 0), 1) * count;
  const index = Math.min(count - 1, Math.floor(scaled));
  const column = columns[index];
  const within = Math.min(column.length - 1, Math.floor((scaled - index) * column.length));
  return column.startDay + within;
}

/**
 * Stacks overlapping items on separate lanes. Returns the lane of each item
 * (same order as the input) and how many lanes are needed.
 */
export function packLanes(items: { start: number; end: number }[]): {
  lanes: number[];
  laneCount: number;
} {
  const order = items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.start - b.item.start || a.item.end - b.item.end || a.index - b.index);

  const laneEnds: number[] = [];
  const lanes = new Array<number>(items.length).fill(0);

  for (const { item, index } of order) {
    let lane = laneEnds.findIndex((end) => end < item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else {
      laneEnds[lane] = item.end;
    }
    lanes[index] = lane;
  }

  return { lanes, laneCount: Math.max(1, laneEnds.length) };
}
