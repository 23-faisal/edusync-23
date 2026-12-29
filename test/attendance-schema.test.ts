import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  attendanceStatusEnum,
  staffAttendance,
  studentAttendance,
  teacherAttendance,
} from "@/lib/db/schema";

describe("attendance schema", () => {
  it("defines attendance statuses", () => {
    expect(attendanceStatusEnum.enumValues).toEqual([
      "present",
      "absent",
      "late",
      "excused",
    ]);
  });

  it("defines student and teacher attendance with one record per day", () => {
    expect(Object.keys(getTableColumns(studentAttendance))).toEqual(
      expect.arrayContaining([
        "studentId",
        "classId",
        "sectionId",
        "date",
        "status",
        "remarks",
        "recordedById",
      ]),
    );
    expect(Object.keys(getTableColumns(teacherAttendance))).toEqual(
      expect.arrayContaining([
        "teacherId",
        "date",
        "status",
        "remarks",
        "recordedById",
      ]),
    );

    expect(
      getTableConfig(studentAttendance).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("student_attendance_student_date_unique");
    expect(
      getTableConfig(teacherAttendance).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("teacher_attendance_teacher_date_unique");
    expect(Object.keys(getTableColumns(staffAttendance))).toEqual(
      expect.arrayContaining([
        "userId",
        "date",
        "status",
        "remarks",
        "recordedById",
      ]),
    );
    expect(
      getTableConfig(staffAttendance).indexes.map(
        (index) => index.config.name,
      ),
    ).toContain("staff_attendance_school_user_date_unique");
  });
});
