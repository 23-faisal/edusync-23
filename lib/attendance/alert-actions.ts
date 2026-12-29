"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import type { AcademicActionResult } from "@/lib/academic/action-state";
import { actionError, actionSuccess } from "@/lib/academic/action-utils";
import { ATTENDANCE_ALERT_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import { attendanceAlerts } from "@/lib/db/schema";
import { db } from "@/lib/db";
import { requireSchoolActionContext } from "@/lib/schools/context";

const setAlertReadStateSchema = z.object({
  alertId: z.uuid("Select a valid absence alert."),
  read: z.boolean(),
});

function revalidateAlertPaths() {
  revalidatePath("/teacher");
  revalidatePath("/admin");
  revalidatePath("/attendance-follow-up");
}

export async function setAttendanceAlertReadStateAction(input: {
  alertId: string;
  read: boolean;
}): Promise<AcademicActionResult> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return actionError(ATTENDANCE_ALERT_GUEST_READ_ONLY_MESSAGE);
  }

  if (!can(context.user, "attendance.absence_alert.view")) {
    throw new PermissionDeniedError("attendance.absence_alert.view");
  }

  const parsed = setAlertReadStateSchema.safeParse(input);

  if (!parsed.success) {
    return actionError(
      parsed.error.issues[0]?.message ?? "Invalid absence alert request.",
    );
  }

  const { alertId, read } = parsed.data;
  const { schoolId, user } = context;

  const [alert] = await db
    .select({
      id: attendanceAlerts.id,
      recipientUserId: attendanceAlerts.recipientUserId,
    })
    .from(attendanceAlerts)
    .where(
      and(
        eq(attendanceAlerts.id, alertId),
        eq(attendanceAlerts.schoolId, schoolId),
      ),
    )
    .limit(1);

  if (!alert) {
    return actionError("Absence alert not found in the active school.");
  }

  if (
    user.role === "class_teacher" &&
    alert.recipientUserId !== user.id
  ) {
    return actionError(
      "You can only update absence alerts assigned to you.",
    );
  }

  await db
    .update(attendanceAlerts)
    .set({
      readAt: read ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(attendanceAlerts.id, alertId),
        eq(attendanceAlerts.schoolId, schoolId),
      ),
    );

  revalidateAlertPaths();

  return actionSuccess(
    read ? "Absence alert marked as read." : "Absence alert marked as unread.",
  );
}
