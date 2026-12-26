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
import { auditLogs, classes, sections, students, users } from "@/lib/db/schema";
import {
  requireStudentManager,
  STUDENT_GUEST_READ_ONLY_MESSAGE,
} from "@/lib/students/access";
import {
  getAdmissionNumberPrefix,
  getAdmissionYear,
  getNextAdmissionNumber,
  normalizeAdmissionNumber,
} from "@/lib/students/admission";
import { formatStudentStatus } from "@/lib/students/display";
import {
  createStudentSchema,
  studentDetailsSchema,
  updateStudentStatusSchema,
} from "@/lib/students/validation";

const studentIdSchema = z.uuid("Invalid student.");

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

function revalidateStudentPaths(studentId?: string) {
  revalidatePath("/students");
  revalidatePath("/lists/students");

  if (studentId) {
    revalidatePath(`/students/${studentId}`);
  }
}

async function validateClassSection(
  tx: Transaction,
  schoolId: string,
  classId: string | null,
  sectionId: string | null,
): Promise<Partial<Record<string, string>> | null> {
  if (classId) {
    const [schoolClass] = await tx
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.schoolId, schoolId)))
      .limit(1);

    if (!schoolClass) {
      return { classId: "The selected class no longer exists." };
    }
  } else if (sectionId) {
    return { classId: "Select a class before selecting a section." };
  }

  if (sectionId) {
    const [section] = await tx
      .select({ id: sections.id, classId: sections.classId })
      .from(sections)
      .where(
        and(eq(sections.id, sectionId), eq(sections.schoolId, schoolId)),
      )
      .limit(1);

    if (!section) {
      return { sectionId: "The selected section no longer exists." };
    }

    if (section.classId !== classId) {
      return {
        sectionId: "Select a section that belongs to the selected class.",
      };
    }
  }

  return null;
}

function parseStudentBaseFormData(formData: FormData) {
  const rawAdmissionNumber = getOptionalFormString(
    formData,
    "admissionNumber",
  );

  return {
    fullName: getFormString(formData, "fullName"),
    email: getFormString(formData, "email"),
    admissionNumber: rawAdmissionNumber
      ? normalizeAdmissionNumber(rawAdmissionNumber)
      : null,
    classId: getOptionalFormString(formData, "classId"),
    sectionId: getOptionalFormString(formData, "sectionId"),
    dateOfBirth: getOptionalFormString(formData, "dateOfBirth"),
    admissionDate: getFormString(formData, "admissionDate"),
    phone: getOptionalFormString(formData, "phone"),
    address: getOptionalFormString(formData, "address"),
  };
}

export async function createStudentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireStudentManager();

  if (!actor) {
    return formErrorState(STUDENT_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = createStudentSchema.safeParse({
    ...parseStudentBaseFormData(formData),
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

      const referenceErrors = await validateClassSection(
        tx,
        schoolId,
        parsed.data.classId,
        parsed.data.sectionId,
      );

      if (referenceErrors) {
        return formErrorState(
          "Select valid class and section options.",
          referenceErrors,
        );
      }

      let admissionNumber = parsed.data.admissionNumber;

      if (admissionNumber) {
        const [existingAdmission] = await tx
          .select({ id: students.id })
          .from(students)
          .where(
            and(
              eq(students.schoolId, schoolId),
              eq(students.admissionNumber, admissionNumber),
            ),
          )
          .limit(1);

        if (existingAdmission) {
          return formErrorState(
            "A student with this admission number already exists.",
            {
              admissionNumber:
                "This admission number is already in use.",
            },
          );
        }
      } else {
        const year = getAdmissionYear(parsed.data.admissionDate);
        const prefix = getAdmissionNumberPrefix(year);
        const existingNumbers = await tx
          .select({ admissionNumber: students.admissionNumber })
          .from(students)
          .where(
            and(
              eq(students.schoolId, schoolId),
              like(students.admissionNumber, `${prefix}%`),
            ),
          );

        admissionNumber = getNextAdmissionNumber(
          existingNumbers.map((row) => row.admissionNumber),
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
          role: "student",
          isActive: true,
        })
        .returning({ id: users.id });

      const [createdStudent] = await tx
        .insert(students)
        .values({
          schoolId,
          userId: createdUser.id,
          admissionNumber,
          classId: parsed.data.classId,
          sectionId: parsed.data.sectionId,
          dateOfBirth: parsed.data.dateOfBirth,
          admissionDate: parsed.data.admissionDate,
          phone: parsed.data.phone,
          address: parsed.data.address,
          status: "active",
        })
        .returning();

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "student.created",
        entityType: "student",
        entityId: createdStudent.id,
        metadata: {
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          admissionNumber: createdStudent.admissionNumber,
          classId: createdStudent.classId,
          sectionId: createdStudent.sectionId,
          status: createdStudent.status,
        },
      });

      return formSuccessState(
        `${parsed.data.fullName} was registered with admission number ${createdStudent.admissionNumber}.`,
      );
    });

    if (result.status === "success") {
      revalidateStudentPaths();
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A student with this email or admission number already exists.",
        {
          email: "This email may already be registered.",
          admissionNumber: "This admission number may already be in use.",
        },
      );
    }

    console.error("Failed to create student:", error);
    return formErrorState("Unable to register the student. Please try again.");
  }
}

export async function updateStudentAction(
  _previousState: AcademicFormState,
  formData: FormData,
): Promise<AcademicFormState> {
  const actor = await requireStudentManager();

  if (!actor) {
    return formErrorState(STUDENT_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsedId = studentIdSchema.safeParse(getFormString(formData, "id"));

  if (!parsedId.success) {
    return formErrorState("The selected student is invalid.");
  }

  const parsed = studentDetailsSchema.safeParse(
    parseStudentBaseFormData(formData),
  );

  if (!parsed.success) {
    return validationErrorState(parsed.error);
  }

  const admissionNumber = parsed.data.admissionNumber;

  if (!admissionNumber) {
    return formErrorState("Admission number is required.", {
      admissionNumber: "Admission number is required.",
    });
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: students.id,
          userId: students.userId,
          admissionNumber: students.admissionNumber,
          classId: students.classId,
          sectionId: students.sectionId,
          dateOfBirth: students.dateOfBirth,
          admissionDate: students.admissionDate,
          phone: students.phone,
          address: students.address,
          status: students.status,
          name: users.name,
          email: users.email,
        })
        .from(students)
        .innerJoin(
          users,
          and(
            eq(students.userId, users.id),
            eq(users.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(students.id, parsedId.data),
            eq(students.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return formErrorState("The student no longer exists.");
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

      const [admissionConflict] = await tx
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            eq(students.schoolId, schoolId),
            eq(students.admissionNumber, admissionNumber),
            ne(students.id, existing.id),
          ),
        )
        .limit(1);

      if (admissionConflict) {
        return formErrorState(
          "A student with this admission number already exists.",
          {
            admissionNumber: "This admission number is already in use.",
          },
        );
      }

      const referenceErrors = await validateClassSection(
        tx,
        schoolId,
        parsed.data.classId,
        parsed.data.sectionId,
      );

      if (referenceErrors) {
        return formErrorState(
          "Select valid class and section options.",
          referenceErrors,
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
        .update(students)
        .set({
          admissionNumber,
          classId: parsed.data.classId,
          sectionId: parsed.data.sectionId,
          dateOfBirth: parsed.data.dateOfBirth,
          admissionDate: parsed.data.admissionDate,
          phone: parsed.data.phone,
          address: parsed.data.address,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(students.id, existing.id),
            eq(students.schoolId, schoolId),
          ),
        );

      await tx.insert(auditLogs).values({
        schoolId,
        actorId: actor.id,
        action: "student.updated",
        entityType: "student",
        entityId: existing.id,
        metadata: {
          previous: {
            fullName: existing.name,
            email: existing.email,
            admissionNumber: existing.admissionNumber,
            classId: existing.classId,
            sectionId: existing.sectionId,
            dateOfBirth: existing.dateOfBirth,
            admissionDate: existing.admissionDate,
            phone: existing.phone,
            address: existing.address,
          },
          current: {
            fullName: parsed.data.fullName,
            email: parsed.data.email,
            admissionNumber,
            classId: parsed.data.classId,
            sectionId: parsed.data.sectionId,
            dateOfBirth: parsed.data.dateOfBirth,
            admissionDate: parsed.data.admissionDate,
            phone: parsed.data.phone,
            address: parsed.data.address,
          },
        },
      });

      return formSuccessState("Student details updated.");
    });

    if (result.status === "success") {
      revalidateStudentPaths(parsedId.data);
    }

    return result;
  } catch (error) {
    if (isUniqueViolation(error)) {
      return formErrorState(
        "A student with this email or admission number already exists.",
        {
          email: "This email may already be registered.",
          admissionNumber: "This admission number may already be in use.",
        },
      );
    }

    console.error("Failed to update student:", error);
    return formErrorState("Unable to update the student. Please try again.");
  }
}

export async function updateStudentStatusAction(
  id: string,
  status: string,
): Promise<AcademicActionResult> {
  const actor = await requireStudentManager();

  if (!actor) {
    return actionError(STUDENT_GUEST_READ_ONLY_MESSAGE);
  }

  const { schoolId } = actor;

  const parsed = updateStudentStatusSchema.safeParse({
    studentId: id,
    status,
  });

  if (!parsed.success) {
    return actionError("Invalid student status update.");
  }

  try {
    const result = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: students.id,
          userId: students.userId,
          status: students.status,
          admissionNumber: students.admissionNumber,
          name: users.name,
          userIsActive: users.isActive,
        })
        .from(students)
        .innerJoin(
          users,
          and(
            eq(students.userId, users.id),
            eq(users.schoolId, schoolId),
          ),
        )
        .where(
          and(
            eq(students.id, parsed.data.studentId),
            eq(students.schoolId, schoolId),
          ),
        )
        .limit(1);

      if (!existing) {
        return actionError("The student no longer exists.");
      }

      if (existing.status === parsed.data.status) {
        return actionSuccess(
          `${existing.name} is already marked ${formatStudentStatus(parsed.data.status).toLowerCase()}.`,
        );
      }

      const nextUserIsActive = parsed.data.status === "active";

      await tx
        .update(students)
        .set({
          status: parsed.data.status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(students.id, existing.id),
            eq(students.schoolId, schoolId),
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
        action: "student.status_changed",
        entityType: "student",
        entityId: existing.id,
        metadata: {
          admissionNumber: existing.admissionNumber,
          fullName: existing.name,
          previousStatus: existing.status,
          newStatus: parsed.data.status,
          previousUserIsActive: existing.userIsActive,
          newUserIsActive: nextUserIsActive,
        },
      });

      return actionSuccess(
        `${existing.name} is now marked ${formatStudentStatus(parsed.data.status).toLowerCase()}.`,
      );
    });

    if (result.status === "success") {
      revalidateStudentPaths(parsed.data.studentId);
    }

    return result;
  } catch (error) {
    console.error("Failed to update student status:", error);
    return actionError(
      "Unable to update the student status. Please try again.",
    );
  }
}
