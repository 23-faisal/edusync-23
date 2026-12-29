import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import { gradeBands, gradingScales } from "@/lib/db/schema";
import type { GradeBandRow, GradingScaleRow } from "@/lib/grading/types";

export type GradingScalesWithBands = {
  scales: GradingScaleRow[];
  bands: GradeBandRow[];
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function getGradingScalesWithBands(
  schoolId: string,
): Promise<GradingScalesWithBands> {
  if (!isUuid(schoolId)) {
    return { scales: [], bands: [] };
  }

  const scaleRows = await db
    .select({
      id: gradingScales.id,
      name: gradingScales.name,
      isActive: gradingScales.isActive,
    })
    .from(gradingScales)
    .where(eq(gradingScales.schoolId, schoolId))
    .orderBy(desc(gradingScales.isActive), asc(gradingScales.name));

  const bandRows = await db
    .select({
      id: gradeBands.id,
      gradingScaleId: gradeBands.gradingScaleId,
      gradingScaleName: gradingScales.name,
      grade: gradeBands.grade,
      minPercentage: gradeBands.minPercentage,
      maxPercentage: gradeBands.maxPercentage,
      gradePoint: gradeBands.gradePoint,
    })
    .from(gradeBands)
    .innerJoin(
      gradingScales,
      and(
        eq(gradeBands.gradingScaleId, gradingScales.id),
        eq(gradingScales.schoolId, schoolId),
      ),
    )
    .where(eq(gradeBands.schoolId, schoolId))
    .orderBy(
      asc(gradingScales.name),
      desc(gradeBands.minPercentage),
      asc(gradeBands.grade),
    );

  const bandCounts = new Map<string, number>();

  for (const band of bandRows) {
    bandCounts.set(
      band.gradingScaleId,
      (bandCounts.get(band.gradingScaleId) ?? 0) + 1,
    );
  }

  return {
    scales: scaleRows.map((scale) => ({
      ...scale,
      bandCount: bandCounts.get(scale.id) ?? 0,
    })),
    bands: bandRows,
  };
}
