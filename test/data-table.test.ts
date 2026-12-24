import { describe, expect, it } from "vitest";

import {
  applyDataTableQuery,
  buildDataTableSearchParams,
  compareDataTableValues,
  getPaginationItems,
  parseDataTableSearchParams,
  resetDataTableQuery,
  withDataTableFilter,
  withDataTablePage,
  withDataTablePageSize,
  withDataTableSearch,
  withDataTableSort,
  type DataTableQuery,
} from "@/lib/data-table";

type Person = {
  id: number;
  name: string;
  grade: number;
  city: string | null;
};

const people: Person[] = [
  { id: 1, name: "Alice", grade: 2, city: "Dhaka" },
  { id: 2, name: "Bob", grade: 1, city: "Chattogram" },
  { id: 3, name: "Cara", grade: 2, city: null },
  { id: 4, name: "David", grade: 3, city: "Dhaka" },
  { id: 5, name: "Eve", grade: 1, city: "Sylhet" },
];

function createQuery(overrides: Partial<DataTableQuery> = {}): DataTableQuery {
  return {
    search: "",
    page: 1,
    pageSize: 10,
    sort: null,
    direction: "asc",
    filters: {},
    ...overrides,
  };
}

describe("data table URL query helpers", () => {
  it("parses defaults from empty search params", () => {
    const query = parseDataTableSearchParams(new URLSearchParams());

    expect(query).toEqual({
      search: "",
      page: 1,
      pageSize: 10,
      sort: null,
      direction: "asc",
      filters: {},
    });
  });

  it("parses valid search, pagination, sorting, and filter params", () => {
    const params = new URLSearchParams({
      q: "  alice  ",
      page: "3",
      pageSize: "20",
      sort: "name",
      dir: "desc",
      filter_grade: "2",
      unrelated: "keep",
    });

    const query = parseDataTableSearchParams(params, {
      defaultPageSize: 10,
      allowedPageSizes: [10, 20],
      allowedSortIds: ["name", "grade"],
      allowedFilterKeys: ["grade"],
    });

    expect(query).toEqual({
      search: "alice",
      page: 3,
      pageSize: 20,
      sort: "name",
      direction: "desc",
      filters: { grade: "2" },
    });
  });

  it("sanitizes invalid values and ignores disallowed sort/filter keys", () => {
    const params = new URLSearchParams({
      page: "-1",
      pageSize: "999",
      sort: "secret",
      filter_grade: "2",
      filter_unknown: "x",
    });

    const query = parseDataTableSearchParams(params, {
      allowedPageSizes: [10, 20],
      allowedSortIds: ["name"],
      allowedFilterKeys: ["grade"],
    });

    expect(query.page).toBe(1);
    expect(query.pageSize).toBe(10);
    expect(query.sort).toBeNull();
    expect(query.filters).toEqual({ grade: "2" });
  });

  it("supports Next.js page searchParams records with array values", () => {
    const query = parseDataTableSearchParams({
      q: ["first", "second"],
      filter_grade: "3",
    });

    expect(query.search).toBe("first");
    expect(query.filters).toEqual({ grade: "3" });
  });

  it("builds a clean URL query while preserving unrelated params", () => {
    const params = buildDataTableSearchParams(
      {
        search: "alice",
        page: 2,
        pageSize: 20,
        sort: "name",
        direction: "desc",
        filters: { grade: "2" },
      },
      { defaultPageSize: 10 },
      new URLSearchParams("tab=active&filter_old=remove"),
    );

    expect(params.get("q")).toBe("alice");
    expect(params.get("page")).toBe("2");
    expect(params.get("pageSize")).toBe("20");
    expect(params.get("sort")).toBe("name");
    expect(params.get("dir")).toBe("desc");
    expect(params.get("filter_grade")).toBe("2");
    expect(params.get("filter_old")).toBeNull();
    expect(params.get("tab")).toBe("active");
  });

  it("omits default page size and page one from generated URLs", () => {
    const params = buildDataTableSearchParams(createQuery());

    expect(params.toString()).toBe("");
  });

  it("updates query fields and resets page where appropriate", () => {
    const query = createQuery({ page: 4 });
    const searched = withDataTableSearch(query, "bob");
    const filtered = withDataTableFilter(searched, "grade", "2");
    const sorted = withDataTableSort(filtered, "name");
    const toggled = withDataTableSort(sorted, "name");
    const removedFilter = withDataTableFilter(toggled, "grade", "");
    const resized = withDataTablePageSize(removedFilter, 20);
    const paged = withDataTablePage(resized, 2);

    expect(searched.page).toBe(1);
    expect(filtered.filters).toEqual({ grade: "2" });
    expect(sorted.sort).toBe("name");
    expect(sorted.direction).toBe("asc");
    expect(toggled.direction).toBe("desc");
    expect(removedFilter.filters).toEqual({});
    expect(resized.pageSize).toBe(20);
    expect(resized.page).toBe(1);
    expect(paged.page).toBe(2);
  });

  it("resets active table state while preserving page size", () => {
    const query = createQuery({
      search: "alice",
      page: 3,
      pageSize: 20,
      sort: "name",
      direction: "desc",
      filters: { grade: "2" },
    });

    expect(resetDataTableQuery(query)).toEqual({
      search: "",
      page: 1,
      pageSize: 20,
      sort: null,
      direction: "asc",
      filters: {},
    });
  });
});

describe("data table client processing", () => {
  it("filters by search and filters, sorts, and paginates", () => {
    const query = createQuery({
      search: "a",
      filters: { grade: "2" },
      sort: "name",
      direction: "desc",
      page: 1,
      pageSize: 1,
    });

    const result = applyDataTableQuery(people, query, {
      getSearchValue: (person) => `${person.name} ${person.city ?? ""}`,
      filterValues: { grade: (person) => person.grade },
      getSortValue: (person) => person.name,
    });

    expect(result.totalCount).toBe(2);
    expect(result.pageCount).toBe(2);
    expect(result.page).toBe(1);
    expect(result.rows).toEqual([people[2]]);
  });

  it("clamps out-of-range pages to the last available page", () => {
    const result = applyDataTableQuery(
      people,
      createQuery({ page: 99, pageSize: 2 }),
    );

    expect(result.pageCount).toBe(3);
    expect(result.page).toBe(3);
    expect(result.rows).toEqual([people[4]]);
  });

  it("handles empty data safely", () => {
    const result = applyDataTableQuery([], createQuery());

    expect(result).toEqual({
      rows: [],
      totalCount: 0,
      page: 1,
      pageCount: 1,
    });
  });

  it("sorts null values last in both directions", () => {
    const asc = applyDataTableQuery(
      people,
      createQuery({ sort: "city", direction: "asc" }),
      { getSortValue: (person) => person.city },
    );
    const desc = applyDataTableQuery(
      people,
      createQuery({ sort: "city", direction: "desc" }),
      { getSortValue: (person) => person.city },
    );

    expect(asc.rows.at(-1)?.city).toBeNull();
    expect(desc.rows.at(-1)?.city).toBeNull();
    expect(asc.rows[0]?.city).toBe("Chattogram");
    expect(desc.rows[0]?.city).toBe("Sylhet");
  });

  it("compares mixed values deterministically", () => {
    expect(compareDataTableValues("item 2", "item 10")).toBeLessThan(0);
    expect(compareDataTableValues(1, 2, "desc")).toBeGreaterThan(0);
    expect(compareDataTableValues(undefined, "a", "desc")).toBeGreaterThan(0);
  });
});

describe("data table pagination items", () => {
  it("lists all pages when they fit", () => {
    expect(getPaginationItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("uses one ellipsis near the start and end", () => {
    expect(getPaginationItems(1, 10)).toEqual([
      1,
      2,
      3,
      4,
      5,
      "ellipsis-end",
      10,
    ]);
    expect(getPaginationItems(10, 10)).toEqual([
      1,
      "ellipsis-start",
      6,
      7,
      8,
      9,
      10,
    ]);
  });

  it("uses ellipses on both sides in the middle", () => {
    expect(getPaginationItems(5, 10)).toEqual([
      1,
      "ellipsis-start",
      4,
      5,
      6,
      "ellipsis-end",
      10,
    ]);
  });

  it("clamps invalid page inputs", () => {
    expect(getPaginationItems(0, 3)).toEqual([1, 2, 3]);
    expect(getPaginationItems(99, 3)).toEqual([1, 2, 3]);
  });
});
