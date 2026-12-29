import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  attendanceAlertRuleEnum,
  attendanceAlerts,
  attendanceParentContactMethodEnum,
  attendanceParentContacts,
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

  it("defines absence alert rules and deduplicated alert records", () => {
    expect(attendanceAlertRuleEnum.enumValues).toEqual([
      "consecutive",
      "monthly",
    ]);
    expect(Object.keys(getTableColumns(attendanceAlerts))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "studentId",
        "recipientUserId",
        "classId",
        "sectionId",
        "rule",
        "month",
        "threshold",
        "absenceCount",
        "triggerDate",
        "readAt",
      ]),
    );
    expect(
      getTableConfig(attendanceAlerts).indexes.map(
        (index) => index.config.name,
      ),
    ).toEqual(
      expect.arrayContaining([
        "attendance_alerts_student_rule_month_unique",
        "attendance_alerts_recipient_read_idx",
      ]),
    );
  });

  it("defines append-only parent contact attempts with parent and alert links", () => {
    expect(attendanceParentContactMethodEnum.enumValues).toEqual([
      "call",
      "sms",
      "meeting",
      "other",
    ]);
    expect(Object.keys(getTableColumns(attendanceParentContacts))).toEqual(
      expect.arrayContaining([
        "schoolId",
        "studentId",
        "parentId",
        "alertId",
        "method",
        "contactedAt",
        "note",
        "recordedById",
      ]),
    );
    expect(
      getTableConfig(attendanceParentContacts).indexes.map(
        (index) => index.config.name,
      ),
    ).toEqual(
      expect.arrayContaining([
        "attendance_parent_contacts_school_id_idx",
        "attendance_parent_contacts_student_id_idx",
        "attendance_parent_contacts_parent_id_idx",
        "attendance_parent_contacts_alert_id_idx",
      ]),
    );
  });
});
