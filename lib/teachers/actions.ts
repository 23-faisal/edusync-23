"use server";

import { and, eq, like, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import {
  actionError,
  actionSuccess,
  formErrorState,
  formSuccessState,
  getFormString,
  getOptionalFormString,
  isUniqueViolation,
  validationErrorState,
} from "@/lib/academic/action-utils";
import type {
  AcademicActionResult,
  AcademicFormState,
} from "@/lib/academic/action-state";
import { hashPassword } from "@/lib/auth/password";
import { db } from "@/lib/db";
import { auditLogs, teachers, users } from "@/lib/db/schema";
import {
  requireTeacherManager,
  TEACHER_GUEST_READ_ONLY_MESSAGE,
} from "@/lib/teachers/access";
import { formatTeacherStatus } from "@/lib/teachers/display";
import {
  getEmployeeIdPrefix,
  getEmployeeYear,
  getNextEmployeeId,
  normalizeEmployeeId,
} from "@/lib/teachers/employee";
import {
  createTeacherSchema,
  teacherDetailsSchema,
  updateTeacherStatusSchema,
} from "@/lib/teachers/validation";

const teacherIdSchema = z.uuid("Invalid teacher.");

function revalidateTeacherPaths(teacherId?: string) {
  revalidatePath("/teachers");
  revalidatePath("/lists/teacher");
  revalidatePath("/academic/assignments");
  revalidatePath("/academic/routine");

  if (teacherId) {
    revalidatePath(`/teachers/${teacherId}`);
  }
}

function parseTeacherFormData(formData: FormData) {
  const rawEmployeeId = getOptionalFormString(formData, "employeeId");

  return {
    fullName: getFormString(formData, "fullName"),
    email: getFormString(formData, "email"),
    employeeId: rawEmployeeId
      ? normalizeEmployeeId(rawEmployeeId)
      : null,
    phone: getOptionalFormString(formData, "phone"),
    address: getOptionalFormString(formData, "address"),
    qualification: getOptionalFormString(formData, "qualification"),
    joiningDate: getOptionalFormString(formData, "joiningDate"),
  };
}

export async function createTeacherAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireTeacherManager();

  if (!actor) {
    return formErrorState(TEACHER_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = createTeacherSchema.safeParse({
    ...parseTeacherFormData(formData),
    password: getFormString(formData, "password"),
    confirmPassword: getFormString(formData, "confirmPassword"),
  });

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const passwordHash = await hashPassword(parsed.data.password);

  try {
    const result = await db.transaction(async (tx) => {
      const [existingEmail] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.schoolId, schoolId),
            eq(users.email, parsed.data.email),
          ),
        )
        .limit(1);

      if (existingEmail) {
        return formErrorState("An account with this email already exists.", {
          email: "This email is already registered.",
        });
      }

      let employeeId = parsed.data.employeeId;

      if (employeeId) {
        const [existingEmployee] = await tx
          .select({ id: teachers.id })
          .from(teachers)
          .where(
            and(
              eq(teachers.schoolId, schoolId),
              eq(teachers.employeeId, employeeId),
            ),
          )
          .limit(1);

        if (existingEmployee) {
          return formErrorState(
            "A teacher with this employee ID already exists.",
            {
              employeeId: "This employee ID is already in use.",
            },
          );
        }
      } else {
        const year = getEmployeeYear(parsed.data.joiningDate);
        const prefix = getEmployeeIdPrefix(year);
        const existingIds = await tx
          .select({ employeeId: teachers.employeeId })
          .from(teachers)
          .where(
            and(
              eq(teachers.schoolId, schoolId),
              like(teachers.employeeId, `${prefix}%`),
            ),
          );

        employeeId = getNextEmployeeId(
          existingIds.map((row) => row.employeeId),
          year,
        );
      }

      const [createdUser] = await tx
        .insert(users)
        .values({
          schoolId,
          name: parsed.data.fullName,
          username: parsed.data.email,
          email: parsed.data.email,
          passwordHash,
          role: "teacher",
          isActive: true,
        })
        .returning({ id: users.id });

      const [createdTeacher] = await tx
        .insert(teachers)
        .values({
          schoolId,
          userId: createdUser.id,
          employeeId,
          phone: parsed.data.phone,
          address: parsed.data.address,
          qualification: parsed.data.qualification,
          joiningDate: parsed.data.joiningDate,
          status: "active",
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "teacher.created",
        entityType: "teacher",
        entityId: createdTeacher.id,
        metadata: {
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          employeeId: createdTeacher.employeeId,
          qualification: createdTeacher.qualification,
          joiningDate: createdTeacher.joiningDate,
          status: createdTeacher.status,
        },
      });

      return formSuccessState(
        `${parsed.data.fullName} was registered with employee ID ${createdTeacher.employeeId}.`,
      );
    });

    if (result.status === "success") {
      revalidateTeacherPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A teacher with this email or employee ID already exists.",
        {
          email: "This email may already be registered.",
          employeeId: "This employee ID may already be in use.",
        },
      );
    }

    console.error("Failed to create teacher:", error);
    return formErrorState("Unable to register the teacher. Please try again.");
  }
}

export async function updateTeacherAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireTeacherManager();

  if (!actor) {
    return formErrorState(TEACHER_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = teacherIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected teacher is invalid.");
  }

  const parsed = teacherDetailsSchema.safeParse(
    parseTeacherFormData(formData),
  );

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const employeeId = parsed.data.employeeId;

  if (!employeeId) {
    return formErrorState("Employee ID is required.", {
      employeeId: "Employee ID is required.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: teachers.id,
          userId: teachers.userId,
          employeeId: teachers.employeeId,
          phone: teachers.phone,
          address: teachers.address,
          qualification: teachers.qualification,
          joiningDate: teachers.joiningDate,
          status: teachers.status,
          name: users.name,
          email: users.email,
        })
        .from(teachers)
        .innerJoin(
          users,
          and(
            eq(teachers.userId, users.id),
            eq(users.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(teachers.id, parsedId.data),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The teacher no longer exists.");
      }

      const [emailConflict] = await tx
        .select({ id: users.id })
        .from(users)
        .where(
          and(
            eq(users.schoolId, schoolId),
            eq(users.email, parsed.data.email),
            ne(users.id, existing.userId),
          ),
        )
        .limit(1);

      if (emailConflict) {
        return formErrorState("An account with this email already exists.", {
          email: "This email is already registered.",
        });
      }

      const [employeeConflict] = await tx
        .select({ id: teachers.id })
        .from(teachers)
        .where(
          and(
            eq(teachers.schoolId, schoolId),
            eq(teachers.employeeId, employeeId),
            ne(teachers.id, existing.id),
          ),
        )
        .limit(1);

      if (employeeConflict) {
        return formErrorState(
          "A teacher with this employee ID already exists.",
          {
            employeeId: "This employee ID is already in use.",
          },
        );
      }

      await tx
        .update(users)
        .set({
          name: parsed.data.fullName,
          username: parsed.data.email,
          email: parsed.data.email,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.id, existing.userId),
            eq(users.schoolId, schoolId),
          ),
        );

      await tx
        .update(teachers)
        .set({
          employeeId,
          phone: parsed.data.phone,
          address: parsed.data.address,
          qualification: parsed.data.qualification,
          joiningDate: parsed.data.joiningDate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(teachers.id, existing.id),
            eq(teachers.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "teacher.updated",
        entityType: "teacher",
        entityId: existing.id,
        metadata: {
          previous: {
            fullName: existing.name,
            email: existing.email,
            employeeId: existing.employeeId,
            phone: existing.phone,
            address: existing.address,
            qualification: existing.qualification,
            joiningDate: existing.joiningDate,
          },
          current: {
            fullName: parsed.data.fullName,
            email: parsed.data.email,
            employeeId,
            phone: parsed.data.phone,
            address: parsed.data.address,
            qualification: parsed.data.qualification,
            joiningDate: parsed.data.joiningDate,
          },
        },
      });

      return formSuccessState("Teacher details updated.");
    });

    if (result.status === "success") {
      revalidateTeacherPaths(parsedId.data);
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A teacher with this email or employee ID already exists.",
        {
          email: "This email may already be registered.",
          employeeId: "This employee ID may already be in use.",
        },
      );
    }

    console.error("Failed to update teacher:", error);
    return formErrorState("Unable to update the teacher. Please try again.");
  }
}

export async function updateTeacherStatusAction(
  id: string,
  status: string,
): Promise<AcademicActionResult> {
  const actor = await requireTeacherManager();

  if (!actor) {
    return actionError(TEACHER_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = updateTeacherStatusSchema.safeParse({
    teacherId: id,
    status,
  });

  if (!parsed.success) {
    return actionError("Invalid teacher status update.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: teachers.id,
          userId: teachers.userId,
          status: teachers.status,
          employeeId: teachers.employeeId,
          name: users.name,
          userIsActive: users.isActive,
        })
        .from(teachers)
        .innerJoin(
          users,
          and(
            eq(teachers.userId, users.id),
            eq(users.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(teachers.id, parsed.data.teacherId),
            eq(teachers.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The teacher no longer exists.");
      }

      if (existing.status === parsed.data.status) {
        return actionSuccess(
          `${existing.name} is already marked ${formatTeacherStatus(parsed.data.status).toLowerCase()}.`,
        );
      }

      const nextUserIsActive = parsed.data.status === "active";

      await tx
        .update(teachers)
        .set({
          status: parsed.data.status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(teachers.id, existing.id),
            eq(teachers.schoolId, schoolId),
          ),
        );

      await tx
        .update(users)
        .set({
          isActive: nextUserIsActive,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.id, existing.userId),
            eq(users.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "teacher.status_changed",
        entityType: "teacher",
        entityId: existing.id,
        metadata: {
          employeeId: existing.employeeId,
          fullName: existing.name,
          previousStatus: existing.status,
          newStatus: parsed.data.status,
          previousUserIsActive: existing.userIsActive,
          newUserIsActive: nextUserIsActive,
        },
      });

      return actionSuccess(
        `${existing.name} is now marked ${formatTeacherStatus(parsed.data.status).toLowerCase()}.`,
      );
    });

    if (result.status === "success") {
      revalidateTeacherPaths(parsed.data.teacherId);
    }

    return result;
  } catch (error) {
    console.error("Failed to update teacher status:", error);
    return actionError(
      "Unable to update the teacher status. Please try again.",
    );
  }
}
