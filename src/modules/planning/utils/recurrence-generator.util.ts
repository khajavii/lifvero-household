import { RecurrenceFrequency } from '../planning.types';

/**
 * Input parameters for generating recurrence occurrence dates.
 */
export interface RecurrenceRuleInput {
  startDate: string;
  frequency: RecurrenceFrequency;
  interval: number;
  weekdays?: number[] | null;
  endsOn?: string | null;
  maxHorizonDays: number;
  maxOccurrences: number;
}

/**
 * Parses a `YYYY-MM-DD` string into a UTC Date at midnight.
 *
 * @param dateStr - Date string in `YYYY-MM-DD` format.
 * @returns UTC Date instance.
 */
function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/**
 * Formats a UTC Date instance as `YYYY-MM-DD`.
 *
 * @param date - UTC Date instance.
 * @returns Formatted date string.
 */
function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Adds a number of days to a UTC Date instance.
 *
 * @param date - Source UTC Date.
 * @param days - Days to add.
 * @returns New UTC Date instance.
 */
function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

/**
 * Adds a number of months to a UTC Date instance while clamping to the target month's last day.
 *
 * @param date - Source UTC Date.
 * @param months - Months to add.
 * @param anchorDay - Original day-of-month to preserve when possible.
 * @returns New UTC Date instance.
 */
function addMonthsClamped(date: Date, months: number, anchorDay: number): Date {
  const targetYear = date.getUTCFullYear();
  const targetMonth = date.getUTCMonth() + months;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return new Date(Date.UTC(targetYear, targetMonth, Math.min(anchorDay, lastDayOfTargetMonth)));
}

/**
 * Generates an ordered, deduplicated list of `YYYY-MM-DD` occurrence dates for a recurrence rule.
 *
 * @param rule - Recurrence rule configuration.
 * @returns Array of `YYYY-MM-DD` date strings.
 */
export function generateOccurrenceDates(rule: RecurrenceRuleInput): string[] {
  const start = parseUtcDate(rule.startDate);
  const horizonEnd = addDays(start, Math.max(1, rule.maxHorizonDays));
  const endLimit = rule.endsOn ? parseUtcDate(rule.endsOn) : horizonEnd;
  const effectiveEnd = endLimit.getTime() < horizonEnd.getTime() ? endLimit : horizonEnd;

  if (effectiveEnd.getTime() < start.getTime()) {
    return [];
  }

  const dates: string[] = [];
  const seen = new Set<string>();
  const interval = Math.max(1, rule.interval);

  const pushDate = (d: Date) => {
    const formatted = formatUtcDate(d);
    if (!seen.has(formatted)) {
      seen.add(formatted);
      dates.push(formatted);
    }
  };

  if (rule.frequency === RecurrenceFrequency.DAILY) {
    let cursor = start;
    while (cursor.getTime() <= effectiveEnd.getTime() && dates.length < rule.maxOccurrences) {
      pushDate(cursor);
      cursor = addDays(cursor, interval);
    }
    return dates;
  }

  if (rule.frequency === RecurrenceFrequency.WEEKLY) {
    const selectedDays =
      rule.weekdays && rule.weekdays.length > 0
        ? Array.from(new Set(rule.weekdays.filter((d) => d >= 0 && d <= 6))).sort((a, b) => a - b)
        : [start.getUTCDay()];

    // Align to the Sunday of the start week, then step by `interval` weeks.
    const startWeekSunday = addDays(start, -start.getUTCDay());
    let weekCursor = startWeekSunday;

    while (weekCursor.getTime() <= effectiveEnd.getTime() && dates.length < rule.maxOccurrences) {
      for (const weekday of selectedDays) {
        const candidate = addDays(weekCursor, weekday);
        if (
          candidate.getTime() >= start.getTime() &&
          candidate.getTime() <= effectiveEnd.getTime() &&
          dates.length < rule.maxOccurrences
        ) {
          pushDate(candidate);
        }
      }
      weekCursor = addDays(weekCursor, interval * 7);
    }
    return dates;
  }

  // Monthly recurrence
  const anchorDay = start.getUTCDate();
  let monthStep = 0;
  while (dates.length < rule.maxOccurrences) {
    const candidate = addMonthsClamped(start, monthStep * interval, anchorDay);
    if (candidate.getTime() > effectiveEnd.getTime()) {
      break;
    }
    pushDate(candidate);
    monthStep += 1;
  }

  return dates;
}
