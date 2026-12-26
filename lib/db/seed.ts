import { hash } from "bcryptjs";
import { config } from "dotenv";
import { and, eq, isNull } from "drizzle-orm";

import {
  academicSessions,
  classes,
  DEFAULT_SCHOOL_CODE,
  DEFAULT_SCHOOL_ID,
  DEFAULT_SCHOOL_NAME,
  DEFAULT_WORKING_DAYS,
  schools,
  sections,
  subjects,
  users,
} from "./schema";

config({ path: [".env.local", ".env"], quiet: true });

const DEFAULT_ADMIN_EMAIL = "admin@edusync23.local";
const DEFAULT_ADMIN_PASSWORD = "Admin@12345";

async function seed() {
  const { db, pool } = await import("./index");
  const { env } = await import("@/lib/env");

  const adminEmail =
    process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;

  if (env.NODE_ENV === "production" && adminPassword === DEFAULT_ADMIN_PASSWORD) {
    throw new Error(
      "SEED_ADMIN_PASSWORD must be set explicitly when seeding in production.",
    );
  }

  if (env.SUPER_ADMIN_SCHOOL_ID === DEFAULT_SCHOOL_CODE) {
    throw new Error(
      "SUPER_ADMIN_SCHOOL_ID must be a reserved platform School ID and cannot match the default school code.",
    );
  }

  try {
    const passwordHash = await hash(adminPassword, 12);

    await db
      .insert(schools)
      .values({
        id: DEFAULT_SCHOOL_ID,
        code: DEFAULT_SCHOOL_CODE,
        name: DEFAULT_SCHOOL_NAME,
        status: "active",
        workingDays: DEFAULT_WORKING_DAYS,
      })
      .onConflictDoUpdate({
        target: schools.id,
        set: {
          code: DEFAULT_SCHOOL_CODE,
          name: DEFAULT_SCHOOL_NAME,
          status: "active",
          updatedAt: new Date(),
        },
      });

    const [admin] = await db
      .insert(users)
      .values({
        schoolId: DEFAULT_SCHOOL_ID,
        username: adminEmail,
        name: "System Administrator",
        email: adminEmail,
        passwordHash,
        role: "admin",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [users.schoolId, users.email],
        set: {
          username: adminEmail,
          name: "System Administrator",
          passwordHash,
          role: "admin",
          isActive: true,
          updatedAt: new Date(),
        },
      })
      .returning({ id: users.id, email: users.email });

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

    const [session] = await db
      .insert(academicSessions)
      .values({
        schoolId: DEFAULT_SCHOOL_ID,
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
        schoolId: DEFAULT_SCHOOL_ID,
        academicSessionId: session.id,
        name: "Grade 1",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [classes.schoolId, classes.academicSessionId, classes.name],
        set: { isActive: true, updatedAt: new Date() },
      })
      .returning({ id: classes.id });

    await db
      .insert(sections)
      .values({
        schoolId: DEFAULT_SCHOOL_ID,
        classId: schoolClass.id,
        name: "A",
        capacity: 40,
      })
      .onConflictDoUpdate({
        target: [sections.schoolId, sections.classId, sections.name],
        set: { capacity: 40, updatedAt: new Date() },
      });

    const [subject] = await db
      .insert(subjects)
      .values({
        schoolId: DEFAULT_SCHOOL_ID,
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

    console.log("Seed completed:");
    console.log(`- School: ${DEFAULT_SCHOOL_NAME} (${DEFAULT_SCHOOL_CODE})`);
    console.log(`- Admin: ${admin.email} (${admin.id})`);
    if (superAdmin) {
      console.log(
        `- Super Admin: ${superAdmin.email} (${superAdmin.id}) — sign in with School ID ${env.SUPER_ADMIN_SCHOOL_ID}`,
      );
    } else {
      console.warn(
        "Super Admin bootstrap skipped. Set SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD to create it.",
      );
    }
    console.log(`- Academic session: ${session.id}`);
    console.log(`- Class: Grade 1 (${schoolClass.id})`);
    console.log(`- Subject: Mathematics (${subject.id})`);

    if (adminPassword === DEFAULT_ADMIN_PASSWORD) {
      console.warn(
        "Using the default admin password. Change SEED_ADMIN_PASSWORD before using this in any shared environment.",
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
