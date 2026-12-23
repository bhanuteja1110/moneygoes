import type {
  RecurringFrequency,
  RecurringRule,
  ScheduledOccurrence,
  ScheduledOccurrenceStatus,
  Transaction,
} from "@/types/finance";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  getMonthRange,
  getTodayDateString,
} from "@/lib/date";

const MAX_OCCURRENCE_ITERATIONS = 4000;

function advanceFromAnchor(
  anchorDate: string,
  frequency: RecurringFrequency,
  step: number
): string {
  switch (frequency) {
    case "daily":
      return addDays(anchorDate, step);
    case "weekly":
      return addWeeks(anchorDate, step);
    case "monthly":
      return addMonths(anchorDate, step);
    case "yearly":
      return addYears(anchorDate, step);
  }
}

/**
 * Computes all occurrence dates for a recurring rule within [rangeStart, rangeEnd] inclusive.
 * Always advances from rule.startDate using step multiples so month-end dates (e.g. 31st)
 * never permanently drift after shorter months like February.
 */
export function generateRuleDatesInRange(
  rule: RecurringRule,
  rangeStart: string,
  rangeEnd: string
): string[] {
  if (!rule.isActive) return [];
  if (rule.startDate > rangeEnd) return [];

  const effectiveEnd =
    rule.endDate && rule.endDate < rangeEnd ? rule.endDate : rangeEnd;

  if (effectiveEnd < rangeStart || effectiveEnd < rule.startDate) {
    return [];
  }

  const dates: string[] = [];
  for (let step = 0; step < MAX_OCCURRENCE_ITERATIONS; step++) {
    const occurrenceDate = advanceFromAnchor(
      rule.startDate,
      rule.frequency,
      step
    );
    if (occurrenceDate > effectiveEnd) break;
    if (occurrenceDate >= rangeStart) {
      dates.push(occurrenceDate);
    }
  }

  return dates;
}

/**
 * Generates scheduled occurrences for all rules within [rangeStart, rangeEnd],
 * clearly annotated with whether each occurrence is upcoming, due today, overdue,
 * already recorded as a completed transaction, or skipped.
 */
export function getScheduledOccurrencesInRange(
  rules: RecurringRule[],
  transactions: Transaction[],
  rangeStart: string,
  rangeEnd: string,
  todayStr: string = getTodayDateString()
): ScheduledOccurrence[] {
  const recordedMap = new Map<string, string>();
  for (const tx of transactions) {
    if (tx.recurringRuleId && tx.recurringOccurrenceDate) {
      recordedMap.set(
        `${tx.recurringRuleId}::${tx.recurringOccurrenceDate}`,
        tx.id
      );
    }
  }

  const occurrences: ScheduledOccurrence[] = [];

  for (const rule of rules) {
    if (!rule.isActive) continue;
    const skippedSet = new Set(rule.skippedDates);
    const dates = generateRuleDatesInRange(rule, rangeStart, rangeEnd);

    for (const date of dates) {
      const key = `${rule.id}::${date}`;
      const recordedTransactionId = recordedMap.get(key);

      let status: ScheduledOccurrenceStatus;
      if (recordedTransactionId) {
        status = "recorded";
      } else if (skippedSet.has(date)) {
        status = "skipped";
      } else if (date < todayStr) {
        status = "overdue";
      } else if (date === todayStr) {
        status = "due_today";
      } else {
        status = "upcoming";
      }

      occurrences.push({
        key,
        ruleId: rule.id,
        rule,
        date,
        status,
        recordedTransactionId,
      });
    }
  }

  occurrences.sort(
    (a, b) => a.date.localeCompare(b.date) || a.rule.title.localeCompare(b.rule.title)
  );
  return occurrences;
}

export function getScheduledOccurrencesForMonth(
  rules: RecurringRule[],
  transactions: Transaction[],
  monthKey: string,
  todayStr: string = getTodayDateString()
): ScheduledOccurrence[] {
  const { start, end } = getMonthRange(monthKey);
  return getScheduledOccurrencesInRange(rules, transactions, start, end, todayStr);
}

/**
 * Returns pending (unrecorded & unskipped) occurrences that are due today or overdue
 * within the current month up to todayStr.
 */
export function getActionableDueOccurrences(
  rules: RecurringRule[],
  transactions: Transaction[],
  todayStr: string = getTodayDateString()
): ScheduledOccurrence[] {
  const monthKey = todayStr.slice(0, 7);
  const { start } = getMonthRange(monthKey);
  return getScheduledOccurrencesInRange(
    rules,
    transactions,
    start,
    todayStr,
    todayStr
  ).filter((item) => item.status === "due_today" || item.status === "overdue");
}

/**
 * Finds the next upcoming (or due today) occurrence date for a rule on or after fromDate.
 */
export function getNextOccurrenceDate(
  rule: RecurringRule,
  fromDate: string = getTodayDateString()
): string | null {
  if (!rule.isActive) return null;
  if (rule.endDate && rule.endDate < fromDate) return null;

  const skipped = new Set(rule.skippedDates);
  for (let step = 0; step < MAX_OCCURRENCE_ITERATIONS; step++) {
    const candidate = advanceFromAnchor(rule.startDate, rule.frequency, step);
    if (rule.endDate && candidate > rule.endDate) return null;
    if (candidate >= fromDate && !skipped.has(candidate)) {
      return candidate;
    }
  }
  return null;
}
