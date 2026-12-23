import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  formatDateGroupLabel,
  getDaysInMonth,
  getMonthRange,
  isValidDateString,
  isValidMonthKey,
  shiftMonth,
} from "@/lib/date";

describe("timezone-safe calendar date utilities", () => {
  it("validates real calendar dates including leap years", () => {
    expect(isValidDateString("2026-12-23")).toBe(true);
    expect(isValidDateString("2024-02-29")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
    expect(isValidDateString("2026-04-31")).toBe(false);
    expect(isValidDateString("2026-13-01")).toBe(false);
    expect(isValidMonthKey("2026-12")).toBe(true);
    expect(isValidMonthKey("2026-00")).toBe(false);
  });

  it("shifts months cleanly across year boundaries", () => {
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-03", -5)).toBe("2025-10");
    expect(getDaysInMonth("2024-02")).toBe(29);
    expect(getDaysInMonth("2026-02")).toBe(28);
    expect(getMonthRange("2026-02")).toEqual({
      start: "2026-02-01",
      end: "2026-02-28",
    });
  });

  it("adds days, weeks, months, and years without timezone drift or invalid overflow", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addWeeks("2026-12-23", 2)).toBe("2027-01-06");
    // Month-end clamping
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addYears("2024-02-29", 1)).toBe("2025-02-28");
  });

  it("formats date group labels accurately", () => {
    expect(formatDateGroupLabel("2026-12-23", "2026-12-23")).toBe("Today");
    expect(formatDateGroupLabel("2026-12-22", "2026-12-23")).toBe("Yesterday");
    expect(formatDateGroupLabel("2025-12-20", "2026-12-23")).toContain("2025");
  });
});
