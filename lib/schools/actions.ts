"use server";

import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getSafeCallbackPath } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { schools } from "@/lib/db/schema";
import {
  ACTIVE_SCHOOL_COOKIE_MAX_AGE,
  ACTIVE_SCHOOL_COOKIE_NAME,
} from "@/lib/schools/constants";

const schoolIdSchema = z.uuid();

async function requireSuperAdmin() {
  const user = await requireUser();

  if (user.role !== "super_admin") {
    throw new Error("Only Super Admin can switch the active school.");
  }

  return user;
}

export async function setActiveSchoolAction(formData: FormData): Promise<void> {
  await requireSuperAdmin();

  const parsed = schoolIdSchema.safeParse(formData.get("schoolId"));

  if (!parsed.success) {
    throw new Error("Select a valid school.");
  }

  const [school] = await db
    .select({ id: schools.id })
    .from(schools)
    .where(and(eq(schools.id, parsed.data), eq(schools.status, "active")))
    .limit(1);

  if (!school) {
    throw new Error("Selected school is not available.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_SCHOOL_COOKIE_NAME, school.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ACTIVE_SCHOOL_COOKIE_MAX_AGE,
  });

  const returnTo = getSafeCallbackPath(
    formData.get("returnTo"),
    "/super-admin",
  );

  redirect(returnTo === "/" ? "/super-admin" : returnTo);
}

export async function clearActiveSchoolAction(): Promise<void> {
  await requireSuperAdmin();

  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_SCHOOL_COOKIE_NAME);
  redirect("/super-admin");
}
