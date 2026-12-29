import { describe, expect, it } from "vitest";

import {
  ATTENDANCE_PARENT_CONTACT_METHOD_OPTIONS,
  formatAttendanceParentContactMethod,
  getTelHref,
} from "@/lib/attendance/display";

describe("attendance display helpers", () => {
  it("formats parent contact methods", () => {
    expect(ATTENDANCE_PARENT_CONTACT_METHOD_OPTIONS).toEqual([
      { value: "call", label: "Phone call" },
      { value: "sms", label: "SMS" },
      { value: "meeting", label: "In-person meeting" },
      { value: "other", label: "Other" },
    ]);
    expect(formatAttendanceParentContactMethod("call")).toBe("Phone call");
    expect(formatAttendanceParentContactMethod("meeting")).toBe(
      "In-person meeting",
    );
    expect(formatAttendanceParentContactMethod("unknown")).toBe("unknown");
  });

  it("builds optional tel links from stored phone numbers", () => {
    expect(getTelHref("+92 300 1234567")).toBe("tel:+923001234567");
    expect(getTelHref("(555) 010-9999")).toBe("tel:5550109999");
    expect(getTelHref("  ")).toBeNull();
    expect(getTelHref(null)).toBeNull();
    expect(getTelHref(undefined)).toBeNull();
    expect(getTelHref("not a phone")).toBeNull();
    expect(getTelHref("+1+2")).toBe("tel:+12");
  });
});
