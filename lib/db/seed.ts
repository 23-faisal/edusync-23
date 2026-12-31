import { hash } from "bcryptjs";
import { config } from "dotenv";
import { and, eq, isNull } from "drizzle-orm";

import { DEFAULT_FEE_CATEGORIES } from "@/lib/fees/constants";

import {
  academicSessions,
  classAssignments,
  classes,
  DEFAULT_SCHOOL_CODE,
  DEFAULT_SCHOOL_ID,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_WORKING_DAYS,
  feeCategories,
  parents,
  schools,
  sections,
  studentParents,
  students,
  subjects,
  teacherAssignments,
  teachers,
  users,
} from "./schema";
import type { UserRole } from "./schema";

config({ path: [".env.local", ".env"], quiet: true });

const DEFAULT_ADMIN_EMAIL = "admin@edusync23.local";
const DEFAULT_ADMIN_PASSWORD = "Admin@12345";
const DEFAULT_DEMO_PASSWORD = "Demo@12345";

type SeedSchoolDefinition = {
  code: string;
  name: string;
  fixedId?: string;
  emailDomain: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  website: string;
  admin: {
    username: string;
    email: string;
    name: string;
    passwordKind: "admin" | "demo";
  };
};

type DemoRoleDefinition = {
  role: Exclude<UserRole, "super_admin" | "admin">;
  username: string;
  name: string;
};

const DEMO_ROLE_DEFINITIONS: readonly DemoRoleDefinition[] = [
  { role: "accounts", username: "accounts", name: "Accounts Officer" },
  {
    role: "class_teacher",
    username: "class.teacher",
    name: "Class Teacher",
  },
  { role: "teacher", username: "teacher", name: "Subject Teacher" },
  { role: "student", username: "student", name: "Demo Student" },
  { role: "parent", username: "parent", name: "Demo Parent" },
];

async function seed() {
  const { db, pool } = await import("./index");
  const { env } = await import("@/lib/env");

  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  const demoPassword =
    process.env.SEED_DEMO_PASSWORD || DEFAULT_DEMO_PASSWORD;

  if (env.NODE_ENV === "production" && adminPassword === DEFAULT_ADMIN_PASSWORD) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be set explicitly when seeding in production.",
    );
  }

  if (env.NODE_ENV === "production" && demoPassword === DEFAULT_DEMO_PASSWORD) {
    throw new Error(
      "SEED_DEMO_PASSWORD must be set explicitly when seeding in production.",
    );
  }

  if (env.SUPER_ADMIN_SCHOOL_ID === DEFAULT_SCHOOL_CODE) {
    throw new Error(
      "SUPER_ADMIN_SCHOOL_ID must be a reserved platform School ID and cannot match the default school code.",
    );
  }

  const schoolDefinitions: readonly SeedSchoolDefinition[] = [
    {
      code: DEFAULT_SCHOOL_CODE,
      name: DEFAULT_SCHOOL_NAME,
      fixedId: DEFAULT_SCHOOL_ID,
      emailDomain: "edusync23.local",
      contactEmail: "office@edusync23.local",
      contactPhone: "+92 300 1000000",
      address: "1 Education Avenue",
      website: "https://edusync23.local",
      admin: {
        username: adminEmail,
        email: adminEmail,
        name: "System Administrator",
        passwordKind: "admin",
      },
    },
    {
      code: "GREENWOOD",
      name: "Greenwood High School",
      emailDomain: "greenwood.edusync23.local",
      contactEmail: "office@greenwood.edusync23.local",
      contactPhone: "+92 300 2000000",
      address: "12 Campus Road",
      website: "https://greenwood.edusync23.local",
      admin: {
        username: "admin",
        email: "admin@greenwood.edusync23.local",
        name: "Greenwood Administrator",
        passwordKind: "demo",
      },
    },
  ];

  try {
    const adminPasswordHash = await hash(adminPassword, 12);
    const demoPasswordHash = await hash(demoPassword, 12);

    const seededSchools: Array<{
      code: string;
      name: string;
      admin: string;
      roles: string[];
    }> = [];

    let superAdmin: { id: string; email: string } | null = null;

    if (env.SUPER_ADMIN_EMAIL && env.SUPER_ADMIN_PASSWORD) {
      const superAdminPasswordHash = await hash(env.SUPER_ADMIN_PASSWORD, 12);
      const [existingSuperAdmin] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(isNull(users.schoolId), eq(users.role, "super_admin")))
        .limit(1);

      if (existingSuperAdmin) {
        await db
          .update(users)
          .set({
            email: env.SUPER_ADMIN_EMAIL,
            username: env.SUPER_ADMIN_EMAIL,
            name: "Super Administrator",
            passwordHash: superAdminPasswordHash,
            role: "super_admin",
            isActive: true,
            updatedAt: new Date(),
          })
          .where(eq(users.id, existingSuperAdmin.id));
        superAdmin = {
          id: existingSuperAdmin.id,
          email: env.SUPER_ADMIN_EMAIL,
        };
      } else {
        const [createdSuperAdmin] = await db
          .insert(users)
          .values({
            schoolId: null,
            username: env.SUPER_ADMIN_EMAIL,
            name: "Super Administrator",
            email: env.SUPER_ADMIN_EMAIL,
            passwordHash: superAdminPasswordHash,
            role: "super_admin",
            isActive: true,
          })
          .returning({ id: users.id, email: users.email });
        superAdmin = createdSuperAdmin;
      }

    }

    async function upsertUser(input: {
      schoolId: string;
      username: string;
      email: string;
      name: string;
      role: UserRole;
      passwordHash: string;
    }) {
      const [user] = await db
        .insert(users)
        .values({
          schoolId: input.schoolId,
          username: input.username,
          email: input.email,
          name: input.name,
          passwordHash: input.passwordHash,
          role: input.role,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [users.schoolId, users.username],
          set: {
            email: input.email,
            name: input.name,
            passwordHash: input.passwordHash,
            role: input.role,
            isActive: true,
            updatedAt: new Date(),
          },
        })
        .returning({
          id: users.id,
          username: users.username,
          email: users.email,
        });

      return user;
    }

    for (const definition of schoolDefinitions) {
      const schoolValues = {
        code: definition.code,
        name: definition.name,
        status: "active" as const,
        contactEmail: definition.contactEmail,
        contactPhone: definition.contactPhone,
        address: definition.address,
        website: definition.website,
        workingDays: DEFAULT_WORKING_DAYS,
      };

      let school: { id: string; code: string; name: string };

      if (definition.fixedId) {
        const [upserted] = await db
          .insert(schools)
          .values({ id: definition.fixedId, ...schoolValues })
          .onConflictDoUpdate({
            target: schools.id,
            set: {
              ...schoolValues,
              updatedAt: new Date(),
            },
          })
          .returning({
            id: schools.id,
            code: schools.code,
            name: schools.name,
          });
        school = upserted;
      } else {
        const [upserted] = await db
          .insert(schools)
          .values(schoolValues)
          .onConflictDoUpdate({
            target: schools.code,
            set: {
              ...schoolValues,
              updatedAt: new Date(),
            },
          })
          .returning({
            id: schools.id,
            code: schools.code,
            name: schools.name,
          });
        school = upserted;
      }

      const [session] = await db
        .insert(academicSessions)
        .values({
          schoolId: school.id,
          name: "2026-2027",
          startDate: "2026-09-01",
          endDate: "2027-06-30",
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [academicSessions.schoolId, academicSessions.name],
          set: {
            startDate: "2026-09-01",
            endDate: "2027-06-30",
            isActive: true,
            updatedAt: new Date(),
          },
        })
        .returning({ id: academicSessions.id });

      const [schoolClass] = await db
        .insert(classes)
        .values({
          schoolId: school.id,
          academicSessionId: session.id,
          name: "Grade 1",
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [
            classes.schoolId,
            classes.academicSessionId,
            classes.name,
          ],
          set: { isActive: true, updatedAt: new Date() },
        })
        .returning({ id: classes.id });

      const [section] = await db
        .insert(sections)
        .values({
          schoolId: school.id,
          classId: schoolClass.id,
          name: "A",
          capacity: 40,
        })
        .onConflictDoUpdate({
          target: [sections.schoolId, sections.classId, sections.name],
          set: { capacity: 40, updatedAt: new Date() },
        })
        .returning({ id: sections.id });

      const [subject] = await db
        .insert(subjects)
        .values({
          schoolId: school.id,
          name: "Mathematics",
          code: "MATH",
          description: "Core mathematics",
          isActive: true,
        })
        .onConflictDoUpdate({
          target: [subjects.schoolId, subjects.code],
          set: {
            name: "Mathematics",
            description: "Core mathematics",
            isActive: true,
            updatedAt: new Date(),
          },
        })
        .returning({ id: subjects.id });

      const admin = await upsertUser({
        schoolId: school.id,
        username: definition.admin.username,
        email: definition.admin.email,
        name: definition.admin.name,
        role: "admin",
        passwordHash:
          definition.admin.passwordKind === "admin"
            ? adminPasswordHash
            : demoPasswordHash,
      });

      const roleUsers = new Map<
        DemoRoleDefinition["role"],
        { id: string; username: string | null; email: string }
      >();

      for (const roleDefinition of DEMO_ROLE_DEFINITIONS) {
        const email = `${roleDefinition.username}@${definition.emailDomain}`;
        const user = await upsertUser({
          schoolId: school.id,
          username: roleDefinition.username,
          email,
          name: roleDefinition.name,
          role: roleDefinition.role,
          passwordHash: demoPasswordHash,
        });
        roleUsers.set(roleDefinition.role, user);
      }

      const classTeacherUser = roleUsers.get("class_teacher");
      const subjectTeacherUser = roleUsers.get("teacher");
      const studentUser = roleUsers.get("student");
      const parentUser = roleUsers.get("parent");

      if (
        !classTeacherUser ||
        !subjectTeacherUser ||
        !studentUser ||
        !parentUser
      ) {
        throw new Error("Demo role users were not created.");
      }

      const [classTeacher] = await db
        .insert(teachers)
        .values({
          schoolId: school.id,
          userId: classTeacherUser.id,
          employeeId: "EMP-2026-0001",
          phone: "+92 300 3000001",
          address: definition.address,
          qualification: "M.Ed",
          joiningDate: "2026-08-15",
          status: "active",
        })
        .onConflictDoUpdate({
          target: teachers.userId,
          set: {
            schoolId: school.id,
            employeeId: "EMP-2026-0001",
            phone: "+92 300 3000001",
            address: definition.address,
            qualification: "M.Ed",
            joiningDate: "2026-08-15",
            status: "active",
            updatedAt: new Date(),
          },
        })
        .returning({ id: teachers.id });

      const [subjectTeacher] = await db
        .insert(teachers)
        .values({
          schoolId: school.id,
          userId: subjectTeacherUser.id,
          employeeId: "EMP-2026-0002",
          phone: "+92 300 3000002",
          address: definition.address,
          qualification: "M.Sc",
          joiningDate: "2026-08-15",
          status: "active",
        })
        .onConflictDoUpdate({
          target: teachers.userId,
          set: {
            schoolId: school.id,
            employeeId: "EMP-2026-0002",
            phone: "+92 300 3000002",
            address: definition.address,
            qualification: "M.Sc",
            joiningDate: "2026-08-15",
            status: "active",
            updatedAt: new Date(),
          },
        })
        .returning({ id: teachers.id });

      await db
        .insert(classAssignments)
        .values({
          schoolId: school.id,
          teacherId: classTeacher.id,
          classId: schoolClass.id,
          sectionId: section.id,
        })
        .onConflictDoUpdate({
          target: [
            classAssignments.schoolId,
            classAssignments.classId,
            classAssignments.sectionId,
          ],
          set: {
            teacherId: classTeacher.id,
            updatedAt: new Date(),
          },
        });

      for (const teacher of [classTeacher, subjectTeacher]) {
        await db
          .insert(teacherAssignments)
          .values({
            schoolId: school.id,
            teacherId: teacher.id,
            subjectId: subject.id,
            classId: schoolClass.id,
            sectionId: section.id,
          })
          .onConflictDoNothing({
            target: [
              teacherAssignments.schoolId,
              teacherAssignments.teacherId,
              teacherAssignments.subjectId,
              teacherAssignments.classId,
              teacherAssignments.sectionId,
            ],
          });
      }

      const [student] = await db
        .insert(students)
        .values({
          schoolId: school.id,
          userId: studentUser.id,
          admissionNumber: "ADM-2026-0001",
          classId: schoolClass.id,
          sectionId: section.id,
          dateOfBirth: "2015-04-12",
          admissionDate: "2026-09-01",
          phone: "+92 300 4000001",
          address: definition.address,
          status: "active",
        })
        .onConflictDoUpdate({
          target: students.userId,
          set: {
            schoolId: school.id,
            admissionNumber: "ADM-2026-0001",
            classId: schoolClass.id,
            sectionId: section.id,
            dateOfBirth: "2015-04-12",
            admissionDate: "2026-09-01",
            phone: "+92 300 4000001",
            address: definition.address,
            status: "active",
            updatedAt: new Date(),
          },
        })
        .returning({ id: students.id });

      const [parent] = await db
        .insert(parents)
        .values({
          schoolId: school.id,
          userId: parentUser.id,
          phone: "+92 300 5000001",
          occupation: "Guardian",
          address: definition.address,
        })
        .onConflictDoUpdate({
          target: parents.userId,
          set: {
            schoolId: school.id,
            phone: "+92 300 5000001",
            occupation: "Guardian",
            address: definition.address,
            updatedAt: new Date(),
          },
        })
        .returning({ id: parents.id });

      await db
        .insert(studentParents)
        .values({
          schoolId: school.id,
          studentId: student.id,
          parentId: parent.id,
          relationship: "guardian",
          isPrimary: true,
        })
        .onConflictDoUpdate({
          target: [studentParents.studentId, studentParents.parentId],
          set: {
            schoolId: school.id,
            relationship: "guardian",
            isPrimary: true,
          },
        });

      for (const category of DEFAULT_FEE_CATEGORIES) {
        await db
          .insert(feeCategories)
          .values({
            schoolId: school.id,
            name: category.name,
            description: category.description,
            isActive: true,
          })
          .onConflictDoUpdate({
            target: [feeCategories.schoolId, feeCategories.name],
            set: {
              description: category.description,
              isActive: true,
              updatedAt: new Date(),
            },
          });
      }

      seededSchools.push({
        code: school.code,
        name: school.name,
        admin: admin.email,
        roles: DEMO_ROLE_DEFINITIONS.map(
          (roleDefinition) =>
            `${roleDefinition.username} (${roleDefinition.role})`,
        ),
      });
    }

    console.log("Seed completed:");
    for (const seeded of seededSchools) {
      console.log(`- School: ${seeded.name} (${seeded.code})`);
      console.log(`  Admin: ${seeded.admin}`);
      console.log(`  Demo logins: ${seeded.roles.join(", ")}`);
    }

    if (superAdmin) {
      console.log(
        `- Super Admin: ${superAdmin.email} (${superAdmin.id}) — sign in with School ID ${env.SUPER_ADMIN_SCHOOL_ID}`,
      );
    } else {
      console.warn(
        "Super Admin bootstrap skipped. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to create it.",
      );
    }

    if (adminPassword === DEFAULT_ADMIN_PASSWORD) {
      console.warn(
        "Using the default admin password. Change SEED_ADMIN_PASSWORD before using this in any shared environment.",
      );
    }

    if (demoPassword === DEFAULT_DEMO_PASSWORD) {
      console.warn(
        "Using the default demo password. Change SEED_DEMO_PASSWORD before using this in any shared environment.",
      );
    }
  } finally {
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  console.error("Seeding failed:", error);
  process.exitCode = 1;
});
