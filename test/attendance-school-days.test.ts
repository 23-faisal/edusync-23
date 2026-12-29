import { describe, expect, it } from "vitest";

import {
  addIsoDays,
  countConsecutiveAbsentSchoolDays,
  countMonthlyAbsentSchoolDays,
  getMonthDateRange,
  getMonthKey,
  getNextExpectedSchoolDay,
  getPreviousExpectedSchoolDay,
  getWeekdayName,
  isExpectedSchoolDay,
  type SchoolDayConfig,
} from "@/lib/attendance/school-days";

const MONDAY_TO_FRIDAY: SchoolDayConfig = {
  workingDays: [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ],
  holidays: [],
};

describe("attendance school day helpers", () => {
  it("parses, formats, and shifts ISO dates safely", () => {
    expect(addIsoDays("2026-09-14", 1)).toBe("2026-09-15");
    expect(addIsoDays("2026-08-31", 1)).toBe("2026-09-01");
    expect(addIsoDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addIsoDays("2026-02-30", 1)).toBeNull();
    expect(addIsoDays("not-a-date", 1)).toBeNull();
    expect(getWeekdayName("2026-09-14")).toBe("monday");
    expect(getWeekdayName("2026-09-12")).toBe("saturday");
    expect(getWeekdayName("2026-02-30")).toBeNull();
    expect(getMonthKey("2026-09-14")).toBe("2026-09");
    expect(getMonthKey("2026-13-01")).toBeNull();
    expect(getMonthDateRange("2026-09")).toEqual({
      startDate: "2026-09-01",
      endDate: "2026-09-30",
    });
    expect(getMonthDateRange("2024-02")).toEqual({
      startDate: "2024-02-01",
      endDate: "2024-02-29",
    });
    expect(getMonthDateRange("2026-13")).toBeNull();
  });

  it("evaluates working days, weekends, and school holidays", () => {
    const config: SchoolDayConfig = {
      workingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      holidays: new Set(["2026-09-15"]),
    };

    expect(isExpectedSchoolDay("2026-09-14", config)).toBe(true);
    expect(isExpectedSchoolDay("2026-09-15", config)).toBe(false);
    expect(isExpectedSchoolDay("2026-09-12", config)).toBe(false);
    expect(isExpectedSchoolDay("2026-09-13", config)).toBe(false);
    expect(isExpectedSchoolDay("2026-02-30", config)).toBe(false);
    expect(
      isExpectedSchoolDay("2026-09-12", {
        workingDays: ["saturday"],
        holidays: [],
      }),
    ).toBe(true);
    expect(
      isExpectedSchoolDay("2026-09-14", {
        workingDays: ["Monday "],
        holidays: [],
      }),
    ).toBe(true);
  });

  it("finds the previous and next expected school day across weekends and holidays", () => {
    const config: SchoolDayConfig = {
      workingDays: ["monday", "tuesday", "wednesday", "thursday", "friday"],
      holidays: ["2026-09-15"],
    };

    expect(getPreviousExpectedSchoolDay("2026-09-14", config)).toBe(
      "2026-09-11",
    );
    expect(getPreviousExpectedSchoolDay("2026-09-16", config)).toBe(
      "2026-09-14",
    );
    expect(getNextExpectedSchoolDay("2026-09-11", config)).toBe(
      "2026-09-14",
    );
    expect(getNextExpectedSchoolDay("2026-09-14", config)).toBe(
      "2026-09-16",
    );
    expect(getPreviousExpectedSchoolDay("bad-date", config)).toBeNull();
    expect(getNextExpectedSchoolDay("2026-02-30", config)).toBeNull();
  });

  it("counts consecutive absent school days while skipping non-school days", () => {
    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-14",
        {
          "2026-09-11": "absent",
          "2026-09-12": "absent",
          "2026-09-14": "absent",
        },
        MONDAY_TO_FRIDAY,
      ),
    ).toBe(2);

    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-16",
        new Map([
          ["2026-09-14", "absent"],
          ["2026-09-15", "absent"],
          ["2026-09-16", "absent"],
        ]),
        {
          workingDays: MONDAY_TO_FRIDAY.workingDays,
          holidays: ["2026-09-15"],
        },
      ),
    ).toBe(2);

    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-14",
        {
          "2026-09-11": "late",
          "2026-09-14": "absent",
        },
        MONDAY_TO_FRIDAY,
      ),
    ).toBe(1);

    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-14",
        { "2026-09-14": "present" },
        MONDAY_TO_FRIDAY,
      ),
    ).toBe(0);

    // An unmarked expected school day breaks the streak.
    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-14",
        { "2026-09-10": "absent", "2026-09-14": "absent" },
        MONDAY_TO_FRIDAY,
      ),
    ).toBe(1);

    expect(
      countConsecutiveAbsentSchoolDays(
        "2026-09-13",
        { "2026-09-11": "absent", "2026-09-13": "absent" },
        MONDAY_TO_FRIDAY,
      ),
    ).toBe(0);
  });

  it("counts monthly absences only on expected and marked school days", () => {
    const config: SchoolDayConfig = {
      workingDays: MONDAY_TO_FRIDAY.workingDays,
      holidays: ["2026-09-15"],
    };
    const attendance = new Map([
      ["2026-08-31", "absent"],
      ["2026-09-01", "absent"],
      ["2026-09-02", "absent"],
      ["2026-09-03", "present"],
      ["2026-09-12", "absent"],
      ["2026-09-15", "absent"],
      ["2026-09-16", "absent"],
      ["2026-09-17", "late"],
    ]);

    expect(countMonthlyAbsentSchoolDays("2026-09", attendance, config)).toBe(3);
    expect(countMonthlyAbsentSchoolDays("2026-08", attendance, config)).toBe(1);
    expect(countMonthlyAbsentSchoolDays("2026-13", attendance, config)).toBe(0);
  });
});
