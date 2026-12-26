import { hash } from "bcryptjs";
import { config } from "dotenv";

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
