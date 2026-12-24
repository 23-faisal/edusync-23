import { hash } from "bcryptjs";
import { config } from "dotenv";

import {
  academicSessions,
  classes,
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

    const [admin] = await db
      .insert(users)
      .values({
        name: "System Administrator",
        email: adminEmail,
        passwordHash,
        role: "admin",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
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
        name: "2026-2027",
        startDate: "2026-09-01",
        endDate: "2027-06-30",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: academicSessions.name,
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
        academicSessionId: session.id,
        name: "Grade 1",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [classes.academicSessionId, classes.name],
        set: { isActive: true, updatedAt: new Date() },
      })
      .returning({ id: classes.id });

    await db
      .insert(sections)
      .values({
        classId: schoolClass.id,
        name: "A",
        capacity: 40,
      })
      .onConflictDoUpdate({
        target: [sections.classId, sections.name],
        set: { capacity: 40, updatedAt: new Date() },
      });

    const [subject] = await db
      .insert(subjects)
      .values({
        name: "Mathematics",
        code: "MATH",
        description: "Core mathematics",
        isActive: true,
      })
      .onConflictDoUpdate({
        target: subjects.code,
        set: {
          name: "Mathematics",
          description: "Core mathematics",
          isActive: true,
          updatedAt: new Date(),
        },
      })
      .returning({ id: subjects.id });

    console.log("Seed completed:");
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
