import { ActivityStatus } from '../planning.types';

/**
 * Resolves the current calendar date (`YYYY-MM-DD`) in the specified IANA timezone.
 *
 * Falls back to UTC when no timezone is provided or if the identifier is invalid.
 *
 * @param timezone - Optional IANA timezone identifier (e.g., `America/New_York`, `Asia/Tehran`).
 * @param referenceDate - Optional reference instant (defaults to current time).
 * @returns Date string formatted as `YYYY-MM-DD`.
 */
export function resolveTodayDate(
  timezone?: string,
  referenceDate: Date = new Date(),
): string {
  const safeZone = normalizeTimezone(timezone);
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: safeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(referenceDate);
  } catch {
    return referenceDate.toISOString().slice(0, 10);
  }
}

/**
 * Validates and normalizes an IANA timezone string, falling back to `UTC`.
 *
 * @param timezone - Optional timezone string.
 * @returns Validated IANA timezone name.
 */
export function normalizeTimezone(timezone?: string): string {
  if (!timezone || !timezone.trim()) {
    return 'UTC';
  }
  const candidate = timezone.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

/**
 * Determines whether an activity is overdue relative to the reference today date.
 *
 * Overdue is computed dynamically and is never stored as a separate status.
 *
 * @param activityDate - Activity scheduled date (`YYYY-MM-DD`).
 * @param status - Current activity status.
 * @param todayDate - Current date in the household/user timezone (`YYYY-MM-DD`).
 * @returns True if the activity date is strictly before today and status is neither completed nor skipped.
 */
export function isActivityOverdue(
  activityDate: string,
  status: ActivityStatus,
  todayDate: string,
): boolean {
  if (status === ActivityStatus.COMPLETED || status === ActivityStatus.SKIPPED) {
    return false;
  }
  return activityDate < todayDate;
}
