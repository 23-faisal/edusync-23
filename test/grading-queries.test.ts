import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

const dbSelect = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db", () => ({
  db: { select: dbSelect },
}));

import { getGradingScalesWithBands } from "@/lib/grading/queries";

const SCHOOL_ID = "11111111-1111-4111-8111-111111111111";
const OTHER_SCHOOL_ID = "22222222-2222-4222-8222-222222222222";

const dialect = new PgDialect();

function paramsOf(condition: unknown): unknown[] {
  return dialect.sqlToQuery(
    condition as Parameters<PgDialect["sqlToQuery"]>[0],
  ).params;
}

type QueryRecord = {
  fromTable: string | null;
  joinTables: string[];
  joinConditions: unknown[];
  conditions: unknown[];
  orderByCalls: number;
};

function conditionParams(record: QueryRecord): unknown[] {
  return [...record.joinConditions, ...record.conditions].flatMap(
    (condition) => paramsOf(condition),
  );
}

function setupSelects(results: unknown[][]) {
  const queue = [...results];
  const records: QueryRecord[] = [];

  dbSelect.mockImplementation(() => {
    const record: QueryRecord = {
      fromTable: null,
      joinTables: [],
      joinConditions: [],
      conditions: [],
      orderByCalls: 0,
    };
    records.push(record);
    const rows = queue.shift() ?? [];
    const resolved = Promise.resolve(rows);

    const chain: Record<string, unknown> = {};
    chain.from = vi.fn((table: Parameters<typeof getTableName>[0]) => {
      record.fromTable = getTableName(table);
      return chain;
    });
    chain.innerJoin = vi.fn(
      (table: Parameters<typeof getTableName>[0], condition?: unknown) => {
        record.joinTables.push(getTableName(table));
        if (condition) {
          record.joinConditions.push(condition);
        }
        return chain;
      },
    );
    chain.where = vi.fn((condition?: unknown) => {
      if (condition) {
        record.conditions.push(condition);
      }
      return chain;
    });
    chain.orderBy = vi.fn(() => {
      record.orderByCalls += 1;
      return resolved;
    });
    chain.then = resolved.then.bind(resolved);

    return chain;
  });

  return records;
}

function scaleRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "scale-1",
    name: "Percentage Grading Scale",
    isActive: true,
    ...overrides,
  };
}

function bandRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "band-1",
    gradingScaleId: "scale-1",
    gradingScaleName: "Percentage Grading Scale",
    grade: "A+",
    minPercentage: 80,
    maxPercentage: 100,
    gradePoint: 4,
    ...overrides,
  };
}

describe("grading queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid school identifiers without querying the database", async () => {
    await expect(
      getGradingScalesWithBands("not-a-school"),
    ).resolves.toEqual({ scales: [], bands: [] });

    expect(dbSelect).not.toHaveBeenCalled();
  });

  it("returns school-scoped scales with band counts and school-scoped bands", async () => {
    const records = setupSelects([
      [
        scaleRow(),
        scaleRow({ id: "scale-2", name: "GPA Scale", isActive: false }),
        scaleRow({ id: "scale-3", name: "Empty Scale", isActive: false }),
      ],
      [
        bandRow(),
        bandRow({
          id: "band-2",
          grade: "A",
          minPercentage: 70,
          maxPercentage: 79.99,
          gradePoint: 3.5,
        }),
        bandRow({
          id: "band-3",
          gradingScaleId: "scale-2",
          gradingScaleName: "GPA Scale",
          grade: "B",
          minPercentage: 60,
          maxPercentage: 69.99,
          gradePoint: null,
        }),
      ],
    ]);

    const result = await getGradingScalesWithBands(SCHOOL_ID);

    expect(result.bands).toHaveLength(3);
    expect(result.scales).toEqual([
      {
        id: "scale-1",
        name: "Percentage Grading Scale",
        isActive: true,
        bandCount: 2,
      },
      { id: "scale-2", name: "GPA Scale", isActive: false, bandCount: 1 },
      { id: "scale-3", name: "Empty Scale", isActive: false, bandCount: 0 },
    ]);
    expect(records).toHaveLength(2);

    expect(records[0]?.fromTable).toBe("grading_scales");
    expect(records[0]?.orderByCalls).toBe(1);
    expect(conditionParams(records[0]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[0]!)).not.toContain(OTHER_SCHOOL_ID);

    expect(records[1]?.fromTable).toBe("grade_bands");
    expect(records[1]?.joinTables).toEqual(["grading_scales"]);
    expect(records[1]?.orderByCalls).toBe(1);
    expect(conditionParams(records[1]!)).toContain(SCHOOL_ID);
    expect(conditionParams(records[1]!)).not.toContain(OTHER_SCHOOL_ID);
    expect(paramsOf(records[1]?.joinConditions[0])).toContain(SCHOOL_ID);
  });

  it("returns zero band counts when a school has no grade bands", async () => {
    setupSelects([[scaleRow()], []]);

    await expect(getGradingScalesWithBands(SCHOOL_ID)).resolves.toEqual({
      scales: [
        {
          id: "scale-1",
          name: "Percentage Grading Scale",
          isActive: true,
          bandCount: 0,
        },
      ],
      bands: [],
    });
  });
});
