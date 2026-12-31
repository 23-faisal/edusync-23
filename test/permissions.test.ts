import { describe, expect, it } from "vitest";

import {
  can,
  canAll,
  canAny,
  getGuestPreviewPermissions,
  isReadOnlyPermission,
  PERMISSION_DEFINITIONS,
  PERMISSIONS,
  PermissionDeniedError,
  permissionsForActor,
  rolesWithPermission,
  type Permission,
} from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";

function role(roleName: (typeof USER_ROLES)[number], isGuest = false) {
  return { role: roleName, isGuest };
}

describe("central permission matrix", () => {
  it("denies anonymous or missing actors", () => {
    expect(can(null, "academic.view")).toBe(false);
    expect(can(undefined, "academic.view")).toBe(false);
    expect(can({}, "academic.view")).toBe(false);
  });

  it("gives super_admin platform, override, finance, and Admin password authority", () => {
    const actor = role("super_admin");

    expect(can(actor, "platform.schools.view")).toBe(true);
    expect(can(actor, "platform.schools.manage")).toBe(true);
    expect(can(actor, "platform.history.view")).toBe(true);
    expect(can(actor, "school.dashboard.view")).toBe(true);
    expect(can(actor, "academic.manage")).toBe(true);
    expect(can(actor, "student.manage")).toBe(true);
    expect(can(actor, "teacher.manage")).toBe(true);
    expect(can(actor, "parent.manage")).toBe(true);
    expect(can(actor, "account.accounts_user.manage")).toBe(true);
    expect(can(actor, "account.password.change_school_user")).toBe(true);
    expect(can(actor, "account.password.change_admin")).toBe(true);
    expect(can(actor, "finance.setup.view")).toBe(true);
    expect(can(actor, "finance.view")).toBe(true);
    expect(can(actor, "finance.manage")).toBe(true);
    expect(can(actor, "finance.payment.record")).toBe(true);
    expect(can(actor, "finance.refund.record")).toBe(true);
    expect(can(actor, "finance.reports.view")).toBe(true);
    expect(can(actor, "finance.reports.export")).toBe(true);
    expect(can(actor, "result.view")).toBe(true);
    expect(can(actor, "result.draft.view")).toBe(true);
    expect(can(actor, "result.marks.enter")).toBe(true);
    expect(can(actor, "result.publish")).toBe(true);
    expect(can(actor, "exam.view")).toBe(true);
    expect(can(actor, "exam.manage")).toBe(true);
    expect(can(actor, "grading.view")).toBe(true);
    expect(can(actor, "grading.manage")).toBe(true);
    expect(can(actor, "attendance.student.correct")).toBe(true);
    expect(can(actor, "attendance.staff.correct")).toBe(true);
  });

  it("keeps each role's intended capabilities", () => {
    expect(can(role("admin"), "platform.schools.manage")).toBe(false);
    expect(can(role("admin"), "academic.manage")).toBe(true);
    expect(can(role("admin"), "student.manage")).toBe(true);
    expect(can(role("admin"), "teacher.manage")).toBe(true);
    expect(can(role("admin"), "parent.manage")).toBe(true);
    expect(can(role("admin"), "account.accounts_user.manage")).toBe(true);
    expect(can(role("admin"), "account.password.change_school_user")).toBe(
      true,
    );
    expect(can(role("admin"), "account.password.change_admin")).toBe(false);
    expect(can(role("admin"), "finance.setup.view")).toBe(true);
    expect(can(role("admin"), "finance.view")).toBe(true);
    expect(can(role("admin"), "finance.manage")).toBe(false);
    expect(can(role("admin"), "finance.payment.record")).toBe(false);
    expect(can(role("admin"), "finance.refund.record")).toBe(false);
    expect(can(role("admin"), "finance.receipt.download")).toBe(true);
    expect(can(role("admin"), "finance.reports.view")).toBe(true);
    expect(can(role("admin"), "finance.reports.export")).toBe(true);
    expect(can(role("admin"), "school.history.view")).toBe(true);
    expect(can(role("admin"), "result.view")).toBe(true);
    expect(can(role("admin"), "result.draft.view")).toBe(true);
    expect(can(role("admin"), "result.marks.enter")).toBe(true);
    expect(can(role("admin"), "result.publish")).toBe(true);
    expect(can(role("admin"), "exam.view")).toBe(true);
    expect(can(role("admin"), "exam.manage")).toBe(true);
    expect(can(role("admin"), "grading.view")).toBe(true);
    expect(can(role("admin"), "grading.manage")).toBe(true);
    expect(can(role("admin"), "attendance.student.correct")).toBe(true);

    expect(can(role("accounts"), "school.accounts_dashboard.view")).toBe(true);
    expect(can(role("accounts"), "exam.view")).toBe(true);
    expect(can(role("accounts"), "exam.manage")).toBe(false);
    expect(can(role("accounts"), "grading.view")).toBe(true);
    expect(can(role("accounts"), "grading.manage")).toBe(false);
    expect(can(role("accounts"), "finance.setup.view")).toBe(true);
    expect(can(role("accounts"), "finance.view")).toBe(true);
    expect(can(role("accounts"), "finance.manage")).toBe(true);
    expect(can(role("accounts"), "finance.payment.record")).toBe(true);
    expect(can(role("accounts"), "finance.refund.record")).toBe(true);
    expect(can(role("accounts"), "finance.receipt.download")).toBe(true);
    expect(can(role("accounts"), "finance.reports.view")).toBe(true);
    expect(can(role("accounts"), "finance.reports.export")).toBe(true);
    expect(can(role("accounts"), "student.directory.view")).toBe(true);
    expect(can(role("accounts"), "student.view")).toBe(false);
    expect(can(role("accounts"), "academic.manage")).toBe(false);
    expect(can(role("accounts"), "academic.view")).toBe(false);
    expect(can(role("accounts"), "account.accounts_user.manage")).toBe(false);
    expect(can(role("accounts"), "account.password.change_school_user")).toBe(
      false,
    );
    expect(can(role("accounts"), "attendance.staff.self_mark")).toBe(true);
    expect(can(role("accounts"), "attendance.student.mark")).toBe(false);
    expect(can(role("accounts"), "result.view")).toBe(true);
    expect(can(role("accounts"), "result.draft.view")).toBe(false);
    expect(can(role("accounts"), "result.marks.enter")).toBe(false);
    expect(can(role("accounts"), "result.publish")).toBe(false);
    expect(can(role("accounts"), "school.history.view")).toBe(true);

    expect(can(role("class_teacher"), "academic.view")).toBe(true);
    expect(can(role("class_teacher"), "academic.manage")).toBe(false);
    expect(can(role("class_teacher"), "student.view")).toBe(true);
    expect(can(role("class_teacher"), "student.manage")).toBe(false);
    expect(can(role("class_teacher"), "attendance.student.mark")).toBe(true);
    expect(can(role("class_teacher"), "attendance.student.correct")).toBe(
      false,
    );
    expect(can(role("class_teacher"), "attendance.absence_alert.view")).toBe(
      true,
    );
    expect(can(role("class_teacher"), "attendance.parent_contact.view")).toBe(
      true,
    );
    expect(can(role("class_teacher"), "attendance.parent_contact.log")).toBe(
      true,
    );
    expect(can(role("class_teacher"), "result.draft.view")).toBe(true);
    expect(can(role("class_teacher"), "result.marks.enter")).toBe(true);
    expect(can(role("class_teacher"), "result.publish")).toBe(true);
    expect(can(role("class_teacher"), "exam.view")).toBe(true);
    expect(can(role("class_teacher"), "exam.manage")).toBe(false);
    expect(can(role("class_teacher"), "grading.view")).toBe(true);
    expect(can(role("class_teacher"), "grading.manage")).toBe(false);
    expect(can(role("class_teacher"), "finance.setup.view")).toBe(false);
    expect(can(role("class_teacher"), "finance.view")).toBe(false);
    expect(can(role("class_teacher"), "finance.reports.view")).toBe(false);
    expect(can(role("class_teacher"), "finance.reports.export")).toBe(false);
    expect(can(role("class_teacher"), "school.history.view")).toBe(false);

    expect(can(role("teacher"), "academic.view")).toBe(true);
    expect(can(role("teacher"), "attendance.student.mark")).toBe(false);
    expect(can(role("teacher"), "result.draft.view")).toBe(true);
    expect(can(role("teacher"), "result.marks.enter")).toBe(true);
    expect(can(role("teacher"), "result.publish")).toBe(false);
    expect(can(role("teacher"), "exam.view")).toBe(true);
    expect(can(role("teacher"), "exam.manage")).toBe(false);
    expect(can(role("teacher"), "grading.view")).toBe(true);
    expect(can(role("teacher"), "grading.manage")).toBe(false);
    expect(can(role("teacher"), "parent.directory.view")).toBe(true);
    expect(can(role("teacher"), "finance.setup.view")).toBe(false);
    expect(can(role("teacher"), "finance.view")).toBe(false);
    expect(can(role("teacher"), "finance.reports.view")).toBe(false);
    expect(can(role("teacher"), "finance.reports.export")).toBe(false);

    expect(can(role("student"), "school.student_dashboard.view")).toBe(true);
    expect(can(role("student"), "result.view")).toBe(true);
    expect(can(role("student"), "result.draft.view")).toBe(false);
    expect(can(role("student"), "result.marks.enter")).toBe(false);
    expect(can(role("student"), "result.publish")).toBe(false);
    expect(can(role("student"), "exam.view")).toBe(true);
    expect(can(role("student"), "exam.manage")).toBe(false);
    expect(can(role("student"), "grading.view")).toBe(true);
    expect(can(role("student"), "grading.manage")).toBe(false);
    expect(can(role("student"), "finance.setup.view")).toBe(false);
    expect(can(role("student"), "finance.view")).toBe(true);
    expect(can(role("student"), "finance.receipt.download")).toBe(true);
    expect(can(role("student"), "finance.reports.view")).toBe(false);
    expect(can(role("student"), "finance.reports.export")).toBe(false);
    expect(can(role("student"), "finance.payment.record")).toBe(false);
    expect(can(role("student"), "student.directory.view")).toBe(false);
    expect(can(role("student"), "student.manage")).toBe(false);

    expect(can(role("parent"), "school.parent_dashboard.view")).toBe(true);
    expect(can(role("parent"), "result.view")).toBe(true);
    expect(can(role("parent"), "result.draft.view")).toBe(false);
    expect(can(role("parent"), "result.marks.enter")).toBe(false);
    expect(can(role("parent"), "result.publish")).toBe(false);
    expect(can(role("parent"), "exam.view")).toBe(true);
    expect(can(role("parent"), "exam.manage")).toBe(false);
    expect(can(role("parent"), "grading.view")).toBe(true);
    expect(can(role("parent"), "grading.manage")).toBe(false);
    expect(can(role("parent"), "finance.setup.view")).toBe(false);
    expect(can(role("parent"), "finance.view")).toBe(true);
    expect(can(role("parent"), "finance.receipt.download")).toBe(true);
    expect(can(role("parent"), "finance.reports.view")).toBe(false);
    expect(can(role("parent"), "finance.reports.export")).toBe(false);
    expect(can(role("parent"), "parent.directory.view")).toBe(false);
    expect(can(role("parent"), "parent.manage")).toBe(false);
  });

  it("keeps History append-only for every role", () => {
    for (const roleName of USER_ROLES) {
      expect(can(role(roleName), "history.delete")).toBe(false);
      expect(can(role(roleName), "history.update")).toBe(false);
    }
  });

  it("disables self-service password changes for every role and guest", () => {
    for (const roleName of USER_ROLES) {
      expect(can(role(roleName), "account.password.change_self")).toBe(false);
    }
    expect(
      can(role("admin", true), "account.password.change_self"),
    ).toBe(false);
  });

  it("limits guest preview to read-only permissions of the preview role", () => {
    const guest = role("admin", true);

    expect(can(guest, "dashboard.view")).toBe(true);
    expect(can(guest, "school.dashboard.view")).toBe(true);
    expect(can(guest, "academic.view")).toBe(true);
    expect(can(guest, "exam.view")).toBe(true);
    expect(can(guest, "grading.view")).toBe(true);
    expect(can(guest, "student.view")).toBe(true);
    expect(can(guest, "student.directory.view")).toBe(true);
    expect(can(guest, "teacher.view")).toBe(true);
    expect(can(guest, "finance.setup.view")).toBe(true);
    expect(can(guest, "finance.view")).toBe(true);
    expect(can(guest, "finance.reports.view")).toBe(true);
    expect(can(guest, "finance.reports.export")).toBe(true);
    expect(can(guest, "school.history.view")).toBe(true);
    expect(can(guest, "result.view")).toBe(true);
    expect(can(guest, "result.draft.view")).toBe(true);
    expect(can(guest, "attendance.view")).toBe(true);

    expect(can(guest, "academic.manage")).toBe(false);
    expect(can(guest, "exam.manage")).toBe(false);
    expect(can(guest, "grading.manage")).toBe(false);
    expect(can(guest, "student.manage")).toBe(false);
    expect(can(guest, "teacher.manage")).toBe(false);
    expect(can(guest, "account.accounts_user.manage")).toBe(false);
    expect(can(guest, "account.password.change_school_user")).toBe(false);
    expect(can(guest, "finance.manage")).toBe(false);
    expect(can(guest, "finance.payment.record")).toBe(false);
    expect(can(guest, "attendance.staff.self_mark")).toBe(false);
    expect(can(guest, "result.marks.enter")).toBe(false);
    expect(can(guest, "result.publish")).toBe(false);
    expect(can(guest, "platform.schools.view")).toBe(false);

    for (const permission of getGuestPreviewPermissions()) {
      expect(PERMISSION_DEFINITIONS[permission].readOnly).toBe(true);
    }
    expect(getGuestPreviewPermissions()).toContain("academic.view");
    expect(getGuestPreviewPermissions()).toContain("exam.view");
    expect(getGuestPreviewPermissions()).toContain("grading.view");
    expect(getGuestPreviewPermissions()).toContain("result.draft.view");
    expect(getGuestPreviewPermissions()).not.toContain("result.marks.enter");
    expect(getGuestPreviewPermissions()).not.toContain("academic.manage");
    expect(getGuestPreviewPermissions()).not.toContain("exam.manage");
    expect(getGuestPreviewPermissions()).not.toContain("grading.manage");
  });

  it("exposes derived helpers for permissions and roles", () => {
    expect(PERMISSIONS).toContain("academic.manage");
    expect(PERMISSIONS).toContain("exam.manage");
    expect(PERMISSIONS).toContain("grading.manage");
    expect(rolesWithPermission("academic.manage")).toEqual([
      "admin",
      "super_admin",
    ]);
    expect(rolesWithPermission("exam.manage")).toEqual([
      "admin",
      "super_admin",
    ]);
    expect(rolesWithPermission("grading.manage")).toEqual([
      "admin",
      "super_admin",
    ]);
    expect(rolesWithPermission("finance.setup.view")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);
    expect(rolesWithPermission("finance.manage")).toEqual([
      "accounts",
      "super_admin",
    ]);
    expect(rolesWithPermission("finance.reports.view")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);
    expect(rolesWithPermission("finance.reports.export")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);
    expect(rolesWithPermission("result.marks.enter")).toEqual([
      "admin",
      "super_admin",
      "class_teacher",
      "teacher",
    ]);
    expect(rolesWithPermission("result.publish")).toEqual([
      "class_teacher",
      "admin",
      "super_admin",
    ]);
    expect(isReadOnlyPermission("academic.view")).toBe(true);
    expect(isReadOnlyPermission("academic.manage")).toBe(false);
    expect(isReadOnlyPermission("result.draft.view")).toBe(true);
    expect(isReadOnlyPermission("result.marks.enter")).toBe(false);
    expect(isReadOnlyPermission("exam.view")).toBe(true);
    expect(isReadOnlyPermission("exam.manage")).toBe(false);
    expect(isReadOnlyPermission("grading.view")).toBe(true);
    expect(isReadOnlyPermission("grading.manage")).toBe(false);
    expect(permissionsForActor(role("student"))).toContain("result.view");
    expect(permissionsForActor(role("student"))).not.toContain(
      "academic.view",
    );

    expect(
      canAny(role("teacher"), ["academic.manage", "academic.view"]),
    ).toBe(true);
    expect(
      canAll(role("teacher"), ["academic.manage", "academic.view"]),
    ).toBe(false);

    const error = new PermissionDeniedError("academic.manage");
    expect(error.permission).toBe("academic.manage");
    expect(error.message).toBe(
      "You do not have permission to perform this action.",
    );
  });

  it("has a valid definition for every declared permission", () => {
    for (const permission of PERMISSIONS as Permission[]) {
      const definition = PERMISSION_DEFINITIONS[permission];
      expect(typeof definition.description).toBe("string");
      expect(definition.description.length).toBeGreaterThan(0);
      expect(typeof definition.readOnly).toBe("boolean");
      for (const roleName of definition.roles) {
        expect(USER_ROLES).toContain(roleName);
      }
    }
  });
});
