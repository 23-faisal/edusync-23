import "server-only";

import { and, asc, desc, eq, gte, inArray, lte, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { isoDateSchema } from "@/lib/academic/validation";
import { ATTENDANCE_STAFF_ROLES } from "@/lib/attendance/roles";
import type { AttendanceStatusValue } from "@/lib/attendance/validation";
import { db } from "@/lib/db";
import { staffAttendance, users } from "@/lib/db/schema";
import type { UserRole } from "@/lib/db/schema/auth";

const recordedByUsers = alias(users, "recorded_by_users");

export type StaffDirectoryEntry = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: UserRole;
};

export type StaffAttendanceHistoryRecord = {
  id: string;
  staffUserId: string;
  staffName: string;
  staffUsername: string | null;
  staffRole: UserRole;
  date: string;
  status: AttendanceStatusValue;
  remarks: string | null;
  recordedById: string | null;
  recordedByName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StaffAttendanceHistoryOptions = {
  staffUserId?: string;
  fromDate?: string;
  toDate?: string;
  status?: AttendanceStatusValue;
  limit?: number;
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function getActiveStaffOptions(
  schoolId: string,
): Promise<StaffDirectoryEntry[]> {
  if (!isUuid(schoolId)) {
    return [];
  }

  return db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(
      and(
        eq(users.schoolId, schoolId),
        eq(users.isActive, true),
        inArray(users.role, [...ATTENDANCE_STAFF_ROLES]),
      ),
    )
    .orderBy(asc(users.name));
}

export async function getStaffAttendanceHistory(
  schoolId: string,
  options: StaffAttendanceHistoryOptions = {},
): Promise<StaffAttendanceHistoryRecord[]> {
  if (
    !isUuid(schoolId) ||
    (options.staffUserId !== undefined && !isUuid(options.staffUserId))
  ) {
    return [];
  }

  const conditions: SQL[] = [eq(staffAttendance.schoolId, schoolId)];

  if (options.staffUserId) {
    conditions.push(eq(staffAttendance.userId, options.staffUserId));
  }

  if (
    options.fromDate &&
    isoDateSchema.safeParse(options.fromDate).success
  ) {
    conditions.push(gte(staffAttendance.date, options.fromDate));
  }

  if (options.toDate && isoDateSchema.safeParse(options.toDate).success) {
    conditions.push(lte(staffAttendance.date, options.toDate));
  }

  if (options.status) {
    conditions.push(eq(staffAttendance.status, options.status));
  }

  const limit =
    typeof options.limit === "number" && Number.isFinite(options.limit)
      ? Math.min(Math.max(Math.trunc(options.limit), 1), 500)
      : 100;

  const rows = await db
    .select({
      id: staffAttendance.id,
      staffUserId: staffAttendance.userId,
      staffName: users.name,
      staffUsername: users.username,
      staffRole: users.role,
      date: staffAttendance.date,
      status: staffAttendance.status,
      remarks: staffAttendance.remarks,
      recordedById: staffAttendance.recordedById,
      recordedByName: recordedByUsers.name,
      createdAt: staffAttendance.createdAt,
      updatedAt: staffAttendance.updatedAt,
    })
    .from(staffAttendance)
    .innerJoin(
      users,
      and(
        eq(staffAttendance.userId, users.id),
        eq(users.schoolId, schoolId),
      ),
    )
    .leftJoin(
      recordedByUsers,
      and(
        eq(staffAttendance.recordedById, recordedByUsers.id),
        eq(recordedByUsers.schoolId, schoolId),
      ),
    )
    .where(and(...conditions))
    .orderBy(desc(staffAttendance.date), asc(users.name))
    .limit(limit);

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function getOwnStaffAttendanceForDate(
  schoolId: string,
  userId: string,
  date: string,
): Promise<{
  id: string;
  status: AttendanceStatusValue;
  remarks: string | null;
} | null> {
  if (
    !isUuid(schoolId) ||
    !isUuid(userId) ||
    !isoDateSchema.safeParse(date).success
  ) {
    return null;
  }

  const [row] = await db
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

  return row ?? null;
}
