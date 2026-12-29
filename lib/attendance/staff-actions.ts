"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  formErrorState,
  formSuccessState,
  getFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type { AcademicFormState } from "@/lib/academic/action-state";
import {
  ATTENDANCE_STAFF_ROLES,
  STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE,
  requireStaffAttendanceManager,
  requireStaffSelfAttendanceMarker,
} from "@/lib/attendance/access";
import {
  formatAttendanceStatus,
} from "@/lib/attendance/display";
import {
  markOwnStaffAttendanceSchema,
  markStaffAttendanceSchema,
} from "@/lib/attendance/validation";
import { db } from "@/lib/db";
import { auditLogs, staffAttendance, users } from "@/lib/db/schema";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateStaffAttendancePaths() {
  revalidatePath("/staff-attendance");
  revalidatePath("/teacher");
  revalidatePath("/admin");
  revalidatePath("/accounts");
}

type StaffTarget = {
  id: string;
  name: string;
  username: string | null;
  role: string;
};

async function findActiveStaffTarget(
  tx: Transaction,
  schoolId: string,
  userId: string,
): Promise<StaffTarget | null> {
  const [row] = await tx
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      role: users.role,
    })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        eq(users.schoolId, schoolId),
        eq(users.isActive, true),
        inArray(users.role, [...ATTENDANCE_STAFF_ROLES]),
      ),
    )
    .limit(1);

  return row ?? null;
}

export async function markOwnStaffAttendanceAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireStaffSelfAttendanceMarker();

  if (!actor) {
    return formErrorState(STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = markOwnStaffAttendanceSchema.safeParse({
    date: getFormString(formData, "date"),
    status: getFormString(formData, "status"),
    remarks: getFormString(formData, "remarks"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const { date, status, remarks } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const target = await findActiveStaffTarget(tx, schoolId, actor.id);

      if (!target) {
        return formErrorState(
          "Your account is not an active school staff account.",
        );
      }

      const [existing] = await tx
        .select({
          id: staffAttendance.id,
        })
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.schoolId, schoolId),
            eq(staffAttendance.userId, actor.id),
            eq(staffAttendance.date, date),
          ),
        )
        .limit(1);

      if (existing) {
        return formErrorState(
          "Your attendance for this date has already been recorded. Ask an administrator to correct it.",
          {
            date: "Attendance already exists for this date.",
          },
        );
      }

      await tx.insert(staffAttendance).values({
        schoolId,
        userId: actor.id,
        date,
        status,
        remarks,
        recordedById: actor.id,
      });

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "staff_attendance.marked",
        entityType: "staff_attendance",
        entityId: actor.id,
        metadata: {
          staffUserId: actor.id,
          staffName: target.name,
          staffUsername: target.username,
          staffRole: target.role,
          date,
          status,
          remarks,
          markedOnBehalf: false,
        },
      });

      return formSuccessState(
        `Your attendance for ${date} was marked as ${formatAttendanceStatus(status)}.`,
      );
    });

    if (result.status === "success") {
      revalidateStaffAttendancePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Your attendance for this date has already been recorded.",
        {
          date: "Attendance already exists for this date.",
        },
      );
    }

    console.error("Failed to mark own staff attendance:", error);
    return formErrorState(
      "Unable to save your attendance. Please try again.",
    );
  }
}

export async function markStaffAttendanceAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireStaffAttendanceManager();

  if (!actor) {
    return formErrorState(STAFF_ATTENDANCE_GUEST_READ_ONLY_MESSAGE);
  }

  const parsed = markStaffAttendanceSchema.safeParse({
    userId: getFormString(formData, "userId"),
    date: getFormString(formData, "date"),
    status: getFormString(formData, "status"),
    remarks: getFormString(formData, "remarks"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId } = actor;
  const { userId, date, status, remarks } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const target = await findActiveStaffTarget(tx, schoolId, userId);

      if (!target) {
        return formErrorState(
          "Select an active staff member from the active school.",
          {
            userId:
              "The selected staff member is not an active staff account in this school.",
          },
        );
      }

      const [existing] = await tx
        .select({
          id: staffAttendance.id,
          status: staffAttendance.status,
          remarks: staffAttendance.remarks,
        })
        .from(staffAttendance)
        .where(
          and(
            eq(staffAttendance.schoolId, schoolId),
            eq(staffAttendance.userId, userId),
            eq(staffAttendance.date, date),
          ),
        )
        .limit(1);

      if (existing) {
        if (
          existing.status === status &&
          (existing.remarks ?? null) === remarks
        ) {
          return formSuccessState(
            `${target.name}'s attendance is already up to date.`,
          );
        }

        await tx
          .update(staffAttendance)
          .set({
            status,
            remarks,
            recordedById: actor.id,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(staffAttendance.id, existing.id),
              eq(staffAttendance.schoolId, schoolId),
            ),
          );

        await tx.insert(auditLogs).values({
          schoolId,
          actorId: actor.id,
          action: "staff_attendance.corrected",
          entityType: "staff_attendance",
          entityId: userId,
          metadata: {
            staffUserId: userId,
            staffName: target.name,
            staffUsername: target.username,
            staffRole: target.role,
            date,
            previousStatus: existing.status,
            previousRemarks: existing.remarks,
            status,
            remarks,
          },
        });

        return formSuccessState(
          `Attendance corrected for ${target.name} on ${date}.`,
        );
      }

      await tx.insert(staffAttendance).values({
        schoolId,
        userId,
        date,
        status,
        remarks,
        recordedById: actor.id,
      });

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "staff_attendance.marked",
        entityType: "staff_attendance",
        entityId: userId,
        metadata: {
          staffUserId: userId,
          staffName: target.name,
          staffUsername: target.username,
          staffRole: target.role,
          date,
          status,
          remarks,
          markedOnBehalf: actor.id !== userId,
        },
      });

      return formSuccessState(
        `Attendance marked for ${target.name} on ${date}.`,
      );
    });

    if (result.status === "success") {
      revalidateStaffAttendancePaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "Attendance has already been recorded for this staff member on this date.",
        {
          date: "Attendance already exists for this date.",
        },
      );
    }

    console.error("Failed to mark staff attendance:", error);
    return formErrorState(
      "Unable to save staff attendance. Please try again.",
    );
  }
}
