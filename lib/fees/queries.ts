import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  feeCategories,
  feeStructures,
} from "@/lib/db/schema";
import type { FeeSetupWorkspace } from "@/lib/fees/types";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function emptyWorkspace(): FeeSetupWorkspace {
  return {
    categories: [],
    structures: [],
    sessions: [],
    classes: [],
  };
}

export async function getFeeSetupWorkspace(
  schoolId: string,
): Promise<FeeSetupWorkspace> {
  if (!isUuid(schoolId)) {
    return emptyWorkspace();
  }

  const categoryRows = await db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      description: feeCategories.description,
      isActive: feeCategories.isActive,
    })
    .from(feeCategories)
    .where(eq(feeCategories.schoolId, schoolId))
    .orderBy(desc(feeCategories.isActive), asc(feeCategories.name));

  const structureRows = await db
    .select({
      id: feeStructures.id,
      categoryId: feeStructures.categoryId,
      categoryName: feeCategories.name,
      academicSessionId: feeStructures.academicSessionId,
      academicSessionName: academicSessions.name,
      classId: feeStructures.classId,
      className: classes.name,
      name: feeStructures.name,
      amount: feeStructures.amount,
      frequency: feeStructures.frequency,
      dueDate: feeStructures.dueDate,
      isActive: feeStructures.isActive,
    })
    .from(feeStructures)
    .innerJoin(
      feeCategories,
      and(
        eq(feeStructures.categoryId, feeCategories.id),
        eq(feeCategories.schoolId, schoolId),
      ),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(feeStructures.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(
        eq(feeStructures.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .where(eq(feeStructures.schoolId, schoolId))
    .orderBy(
      desc(feeStructures.isActive),
      asc(feeCategories.name),
      asc(academicSessions.name),
      asc(feeStructures.name),
    );

  const sessionRows = await db
    .select({
      id: academicSessions.id,
      name: academicSessions.name,
      isActive: academicSessions.isActive,
    })
    .from(academicSessions)
    .where(eq(academicSessions.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(academicSessions.name),
    );

  const classRows = await db
    .select({
      id: classes.id,
      name: classes.name,
      academicSessionId: classes.academicSessionId,
      academicSessionName: academicSessions.name,
    })
    .from(classes)
    .innerJoin(
      academicSessions,
      and(
        eq(classes.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(eq(classes.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      asc(academicSessions.name),
      asc(classes.name),
    );

  const structureCounts = new Map<string, number>();

  for (const structure of structureRows) {
    structureCounts.set(
      structure.categoryId,
      (structureCounts.get(structure.categoryId) ?? 0) + 1,
    );
  }

  return {
    categories: categoryRows.map((category) => ({
      ...category,
      structureCount: structureCounts.get(category.id) ?? 0,
    })),
    structures: structureRows,
    sessions: sessionRows,
    classes: classRows,
  };
}
