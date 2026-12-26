import { getTableColumns } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  academicSessions,
  classes,
  sections,
  subjects,
} from "@/lib/db/schema";

describe("academic core schema", () => {
  it("defines session, class, section, and subject columns", () => {
    expect(Object.keys(getTableColumns(academicSessions))).toEqual(
      expect.arrayContaining([
        "id",
        "schoolId",
        "name",
        "startDate",
        "endDate",
        "isActive",
      ]),
    );
    expect(Object.keys(getTableColumns(classes))).toEqual(
      expect.arrayContaining([
        "id",
        "schoolId",
        "academicSessionId",
        "name",
        "isActive",
      ]),
    );
    expect(Object.keys(getTableColumns(sections))).toEqual(
      expect.arrayContaining(["id", "schoolId", "classId", "name", "capacity"]),
    );
    expect(Object.keys(getTableColumns(subjects))).toEqual(
      expect.arrayContaining([
        "id",
        "schoolId",
        "name",
        "code",
        "description",
        "isActive",
      ]),
    );
  });

  it("enforces class and section relationships and uniqueness", () => {
    const classesConfig = getTableConfig(classes);
    expect(classesConfig.foreignKeys).toHaveLength(2);
    expect(classesConfig.indexes.map((index) => index.config.name)).toContain(
      "classes_session_name_unique",
    );

    const sectionsConfig = getTableConfig(sections);
    expect(sectionsConfig.foreignKeys).toHaveLength(2);
    expect(sectionsConfig.indexes.map((index) => index.config.name)).toContain(
      "sections_class_name_unique",
    );
  });
});
