"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import {
  formErrorState,
  formSuccessState,
  getFormString,
  getOptionalFormString,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE } from "@/lib/attendance/access";
import { logParentContactSchema } from "@/lib/attendance/validation";
import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import { db } from "@/lib/db";
import {
  attendanceAlerts,
  attendanceParentContacts,
  auditLogs,
  classAssignments,
  parents,
  studentParents,
  students,
  teachers,
  users,
} from "@/lib/db/schema";
import { requireSchoolActionContext } from "@/lib/schools/context";

function revalidateParentContactPaths() {
  revalidatePath("/attendance-follow-up");
  revalidatePath("/attendance-reports");
  revalidatePath("/teacher");
  revalidatePath("/admin");
}

export async function logParentContactAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return formErrorState(PARENT_CONTACT_GUEST_READ_ONLY_MESSAGE);
  }

  if (!can(context.user, "attendance.parent_contact.log")) {
    throw new PermissionDeniedError("attendance.parent_contact.log");
  }

  const parsed = logParentContactSchema.safeParse({
    studentId: getFormString(formData, "studentId"),
    alertId: getOptionalFormString(formData, "alertId") ?? undefined,
    method: getFormString(formData, "method"),
    note: getFormString(formData, "note"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const { schoolId, user } = context;
  const { studentId, method, note } = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [student] = await tx
        .select({
          id: students.id,
          name: users.name,
          admissionNumber: students.admissionNumber,
          classId: students.classId,
          sectionId: students.sectionId,
        })
        .from(students)
        .innerJoin(
          users,
          and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
        )
        .where(
          and(
            eq(students.id, studentId),
            eq(students.schoolId, schoolId),
            eq(students.status, "active"),
          ),
        )
        .limit(1);

      if (!student) {
        return formErrorState(
          "The selected student was not found in the active school.",
          { studentId: "Select an active student in this school." },
        );
      }

      if (user.role === "class_teacher") {
        if (!student.classId || !student.sectionId) {
          return formErrorState(
            "You can only log parent contact for students in classes assigned to you.",
          );
        }

        const [assignment] = await tx
          .select({ id: classAssignments.id })
          .from(classAssignments)
          .innerJoin(
            teachers,
            and(
              eq(classAssignments.teacherId, teachers.id),
              eq(teachers.schoolId, schoolId),
            ),
          )
          .where(
            and(
              eq(classAssignments.schoolId, schoolId),
              eq(classAssignments.classId, student.classId),
              eq(classAssignments.sectionId, student.sectionId),
              eq(teachers.userId, user.id),
            ),
          )
          .limit(1);

        if (!assignment) {
          return formErrorState(
            "You can only log parent contact for students in classes assigned to you.",
          );
        }
      }

      let alertId: string | null = null;

      if (parsed.data.alertId) {
        const [alert] = await tx
          .select({
            id: attendanceAlerts.id,
            recipientUserId: attendanceAlerts.recipientUserId,
          })
          .from(attendanceAlerts)
          .where(
            and(
              eq(attendanceAlerts.id, parsed.data.alertId),
              eq(attendanceAlerts.schoolId, schoolId),
              eq(attendanceAlerts.studentId, studentId),
            ),
          )
          .limit(1);

        if (!alert) {
          return formErrorState(
            "The selected absence alert was not found for this student in the active school.",
            {
              alertId:
                "Select an absence alert that belongs to this student in the active school.",
            },
          );
        }

        if (
          user.role === "class_teacher" &&
          alert.recipientUserId !== user.id
        ) {
          return formErrorState(
            "You can only log follow-up for absence alerts assigned to you.",
          );
        }

        alertId = alert.id;
      }

      const [parentLink] = await tx
        .select({
          parentId: parents.id,
          parentName: users.name,
          parentPhone: parents.phone,
        })
        .from(studentParents)
        .innerJoin(
          parents,
          and(
            eq(studentParents.parentId, parents.id),
            eq(parents.schoolId, schoolId),
          ),
        )
        .innerJoin(
          users,
          and(eq(parents.userId, users.id), eq(users.schoolId, schoolId)),
        )
        .where(
          and(
            eq(studentParents.schoolId, schoolId),
            eq(studentParents.studentId, studentId),
          ),
        )
        .limit(1);

      const [created] = await tx
        .insert(attendanceParentContacts)
        .values({
          schoolId,
          studentId,
          parentId: parentLink?.parentId ?? null,
          alertId,
          method,
          note,
          recordedById: user.id,
        })
        .returning({
          id: attendanceParentContacts.id,
          contactedAt: attendanceParentContacts.contactedAt,
        });

      if (!created) {
        throw new Error("Parent contact record was not created.");
      }

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: user.id,
        action: "attendance.parent_contact.logged",
        entityType: "attendance_parent_contact",
        entityId: created.id,
        metadata: {
          contactId: created.id,
          studentId,
          studentName: student.name,
          admissionNumber: student.admissionNumber,
          parentId: parentLink?.parentId ?? null,
          parentName: parentLink?.parentName ?? null,
          parentPhone: parentLink?.parentPhone ?? null,
          alertId,
          method,
          note,
          contactedAt: created.contactedAt.toISOString(),
        },
      });

      return formSuccessState("Parent contact logged.");
    });

    if (result.status === "success") {
      revalidateParentContactPaths();
    }

    return result;
  } catch (error) {
    console.error("Failed to log parent contact:", error);
    return formErrorState(
      "Unable to log the parent contact. Please try again.",
    );
  }
}
