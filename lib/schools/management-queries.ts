import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  auditLogs,
  schools,
  users,
  type SchoolStatus,
  type UserRole,
} from "@/lib/db/schema";

export type ManagedSchoolSummary = {
  id: string;
  code: string;
  name: string;
  status: SchoolStatus;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  website: string | null;
  createdAt: string;
  updatedAt: string;
  userCount: number;
  activeUserCount: number;
  adminCount: number;
  accountsCount: number;
};

export type AuditLogEntry = {
  id: string;
  schoolId: string | null;
  schoolName: string | null;
  schoolCode: string | null;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorUsername: string | null;
  actorRole: UserRole | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type ManagedSchoolStaffMember = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: "admin" | "accounts";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ManagedSchoolDetail = {
  id: string;
  code: string;
  name: string;
  status: SchoolStatus;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  website: string | null;
  createdAt: string;
  updatedAt: string;
  staff: ManagedSchoolStaffMember[];
  recentAuditLogs: AuditLogEntry[];
};

export type SuperAdminOverview = {
  totalSchools: number;
  activeSchools: number;
  suspendedSchools: number;
  archivedSchools: number;
  totalSchoolUsers: number;
  totalAdmins: number;
  totalAccountsUsers: number;
  schools: ManagedSchoolSummary[];
  recentAuditLogs: AuditLogEntry[];
};

function clampLimit(limit: number, fallback = 200): number {
  if (!Number.isFinite(limit)) {
    return fallback;
  }

  return Math.min(Math.max(Math.trunc(limit), 1), 500);
}

export async function getManagedSchools(): Promise<ManagedSchoolSummary[]> {
  const rows = await db
    .select({
      id: schools.id,
      code: schools.code,
      name: schools.name,
      status: schools.status,
      contactEmail: schools.contactEmail,
      contactPhone: schools.contactPhone,
      address: schools.address,
      website: schools.website,
      createdAt: schools.createdAt,
      updatedAt: schools.updatedAt,
      userCount: sql<number>`count(${users.id})::int`,
      activeUserCount: sql<number>`(count(${users.id}) filter (where ${users.isActive} = true))::int`,
      adminCount: sql<number>`(count(${users.id}) filter (where ${users.role} = 'admin'))::int`,
      accountsCount: sql<number>`(count(${users.id}) filter (where ${users.role} = 'accounts'))::int`,
    })
    .from(schools)
    .leftJoin(users, eq(users.schoolId, schools.id))
    .groupBy(schools.id)
    .orderBy(asc(schools.name));

  return rows.map((row) => ({
    ...row,
    userCount: Number(row.userCount ?? 0),
    activeUserCount: Number(row.activeUserCount ?? 0),
    adminCount: Number(row.adminCount ?? 0),
    accountsCount: Number(row.accountsCount ?? 0),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

function selectAuditLogRows() {
  return db
    .select({
      id: auditLogs.id,
      schoolId: auditLogs.schoolId,
      schoolName: schools.name,
      schoolCode: schools.code,
      actorId: auditLogs.actorId,
      actorName: users.name,
      actorEmail: users.email,
      actorUsername: users.username,
      actorRole: users.role,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      metadata: auditLogs.metadata,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(schools, eq(auditLogs.schoolId, schools.id))
    .leftJoin(users, eq(auditLogs.actorId, users.id));
}

export async function getGlobalAuditLogs(
  limit = 200,
): Promise<AuditLogEntry[]> {
  const rows = await selectAuditLogRows()
    .orderBy(desc(auditLogs.createdAt))
    .limit(clampLimit(limit));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getSchoolAuditLogs(
  schoolId: string,
  limit = 25,
): Promise<AuditLogEntry[]> {
  const parsed = z.uuid().safeParse(schoolId);

  if (!parsed.success) {
    return [];
  }

  const rows = await selectAuditLogRows()
    .where(eq(auditLogs.schoolId, parsed.data))
    .orderBy(desc(auditLogs.createdAt))
    .limit(clampLimit(limit, 25));

  return rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function getManagedSchoolById(
  schoolId: string,
): Promise<ManagedSchoolDetail | null> {
  const parsed = z.uuid().safeParse(schoolId);

  if (!parsed.success) {
    return null;
  }

  const [school] = await db
    .select()
    .from(schools)
    .where(eq(schools.id, parsed.data))
    .limit(1);

  if (!school) {
    return null;
  }

  const [staffRows, recentAuditLogs] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        role: users.role,
        isActive: users.isActive,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(
        and(
          eq(users.schoolId, school.id),
          inArray(users.role, ["admin", "accounts"]),
        ),
      )
      .orderBy(asc(users.role), asc(users.name)),
    getSchoolAuditLogs(school.id, 25),
  ]);

  return {
    id: school.id,
    code: school.code,
    name: school.name,
    status: school.status,
    contactEmail: school.contactEmail,
    contactPhone: school.contactPhone,
    address: school.address,
    website: school.website,
    createdAt: school.createdAt.toISOString(),
    updatedAt: school.updatedAt.toISOString(),
    staff: staffRows.map((staff) => ({
      ...staff,
      role: staff.role as "admin" | "accounts",
      createdAt: staff.createdAt.toISOString(),
      updatedAt: staff.updatedAt.toISOString(),
    })),
    recentAuditLogs,
  };
}

export async function getSuperAdminOverview(): Promise<SuperAdminOverview> {
  const [managedSchools, recentAuditLogs] = await Promise.all([
    getManagedSchools(),
    getGlobalAuditLogs(10),
  ]);

  return {
    totalSchools: managedSchools.length,
    activeSchools: managedSchools.filter(
      (school) => school.status === "active",
    ).length,
    suspendedSchools: managedSchools.filter(
      (school) => school.status === "suspended",
    ).length,
    archivedSchools: managedSchools.filter(
      (school) => school.status === "archived",
    ).length,
    totalSchoolUsers: managedSchools.reduce(
      (total, school) => total + school.userCount,
      0,
    ),
    totalAdmins: managedSchools.reduce(
      (total, school) => total + school.adminCount,
      0,
    ),
    totalAccountsUsers: managedSchools.reduce(
      (total, school) => total + school.accountsCount,
      0,
    ),
    schools: managedSchools,
    recentAuditLogs,
  };
}
