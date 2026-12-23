// Timezone-safe calendar date utilities using strict local YYYY-MM-DD & YYYY-MM strings.
// Never uses Date.parse("YYYY-MM-DD") which interprets dates in UTC and causes off-by-one shifts.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const SHORT_MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const SHORT_WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function daysInCalendarMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function isValidDateString(value: string): boolean {
  const match = DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || year < 1970 || year > 2100) return false;
  const maxDay = daysInCalendarMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function isValidMonthKey(value: string): boolean {
  const match = MONTH_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  return year >= 1970 && year <= 2100 && month >= 1 && month <= 12;
}

export function parseDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const match = DATE_RE.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function parseMonthParts(monthKey: string): {
  year: number;
  month: number;
} {
  const match = MONTH_RE.exec(monthKey);
  if (!match) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
  };
}

export function formatPartsToDate(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

export function formatPartsToMonth(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${pad2(month)}`;
}

/**
 * Returns today's date in local time as YYYY-MM-DD.
 */
export function getTodayDateString(now: Date = new Date()): string {
  return formatPartsToDate(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate()
  );
}

/**
 * Returns current local month as YYYY-MM.
 */
export function getCurrentMonthKey(now: Date = new Date()): string {
  return formatPartsToMonth(now.getFullYear(), now.getMonth() + 1);
}

export function dateToMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getDaysInMonth(monthKey: string): number {
  const { year, month } = parseMonthParts(monthKey);
  return daysInCalendarMonth(year, month);
}

export function getMonthRange(monthKey: string): { start: string; end: string } {
  const { year, month } = parseMonthParts(monthKey);
  const lastDay = daysInCalendarMonth(year, month);
  return {
    start: formatPartsToDate(year, month, 1),
    end: formatPartsToDate(year, month, lastDay),
  };
}

/**
 * Shifts a YYYY-MM month key by deltaMonths (positive or negative),
 * properly handling year rollovers.
 */
export function shiftMonth(monthKey: string, deltaMonths: number): string {
  const { year, month } = parseMonthParts(monthKey);
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;
  return formatPartsToMonth(nextYear, nextMonth);
}

/**
 * Creates a safe local-noon Date object so DST transitions never shift the calendar day.
 */
function toSafeLocalNoon(dateStr: string): Date {
  const { year, month, day } = parseDateParts(dateStr);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function addDays(dateStr: string, days: number): string {
  const d = toSafeLocalNoon(dateStr);
  d.setDate(d.getDate() + days);
  return formatPartsToDate(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

export function addWeeks(dateStr: string, weeks: number): string {
  return addDays(dateStr, weeks * 7);
}

/**
 * Adds months while clamping day-of-month to the target month's length.
 * Example: 2026-01-31 + 1 month -> 2026-02-28.
 */
export function addMonths(dateStr: string, months: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const targetMonthKey = shiftMonth(formatPartsToMonth(year, month), months);
  const target = parseMonthParts(targetMonthKey);
  const maxDay = daysInCalendarMonth(target.year, target.month);
  return formatPartsToDate(target.year, target.month, Math.min(day, maxDay));
}

export function addYears(dateStr: string, years: number): string {
  return addMonths(dateStr, years * 12);
}

export function compareDates(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function getTimeOfDayGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function formatMonthYear(monthKey: string): string {
  const { year, month } = parseMonthParts(monthKey);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function formatShortMonthYear(monthKey: string): string {
  const { year, month } = parseMonthParts(monthKey);
  return `${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function formatShortMonth(monthKey: string): string {
  const { month } = parseMonthParts(monthKey);
  return SHORT_MONTH_NAMES[month - 1];
}

export function formatFullDate(dateStr: string): string {
  const d = toSafeLocalNoon(dateStr);
  const weekday = WEEKDAY_NAMES[d.getDay()];
  const monthName = MONTH_NAMES[d.getMonth()];
  return `${weekday}, ${d.getDate()} ${monthName} ${d.getFullYear()}`;
}

export function formatShortDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  return `${day} ${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function formatCompactDate(dateStr: string, currentYear?: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const refYear = currentYear ?? new Date().getFullYear();
  if (year === refYear) {
    return `${day} ${SHORT_MONTH_NAMES[month - 1]}`;
  }
  return `${day} ${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function formatDateGroupLabel(
  dateStr: string,
  todayStr: string = getTodayDateString()
): string {
  if (dateStr === todayStr) return "Today";
  if (dateStr === addDays(todayStr, -1)) return "Yesterday";
  if (dateStr === addDays(todayStr, 1)) return "Tomorrow";

  const d = toSafeLocalNoon(dateStr);
  const weekday = SHORT_WEEKDAY_NAMES[d.getDay()];
  const { year, month, day } = parseDateParts(dateStr);
  const todayYear = parseDateParts(todayStr).year;

  if (year === todayYear) {
    return `${weekday}, ${day} ${SHORT_MONTH_NAMES[month - 1]}`;
  }
  return `${weekday}, ${day} ${SHORT_MONTH_NAMES[month - 1]} ${year}`;
}

export function getWeekOfMonth(dateStr: string): number {
  const { day } = parseDateParts(dateStr);
  return Math.min(5, Math.ceil(day / 7));
}
