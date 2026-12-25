import { describe, expect, it } from "vitest";

import {
  formatAcademicDate,
  formatDayLabel,
  formatTimeLabel,
  formatTimeRange,
} from "@/lib/academic/display";

function isValidTimeLabel(value: string) {
  return value === value.trim() && /\d/.test(value);
}

describe("academic display helpers", () => {
  it("formats valid ISO dates and falls back for missing values", () => {
    const formatted = formatAcademicDate("2026-09-01");
    expect(formatted).toContain("2026");
    expect(formatted).toContain("Sep");
    expect(formatAcademicDate(null)).toBe("—");
    expect(formatAcademicDate("not-a-date")).toBe("not-a-date");
  });

  it("formats weekdays", () => {
    expect(formatDayLabel("monday")).toBe("Monday");
    expect(formatDayLabel("sunday")).toBe("Sunday");
    expect(formatDayLabel("unknown")).toBe("unknown");
  });

  it("formats times and time ranges", () => {
    const single = formatTimeLabel("08:30");
    const range = formatTimeRange("08:30", "09:15");

    expect(isValidTimeLabel(single)).toBe(true);
    expect(range).toContain("–");
    expect(formatTimeLabel(null)).toBe("—");
    expect(formatTimeRange("bad", "bad")).toBe("bad – bad");
  });
});
