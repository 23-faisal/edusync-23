export const DATA_TABLE_PARAM_NAMES = {
  search: "q",
  page: "page",
  pageSize: "pageSize",
  sort: "sort",
  direction: "dir",
  filterPrefix: "filter_",
} as const;

export const DEFAULT_DATA_TABLE_PAGE_SIZE = 10;
export const MAX_DATA_TABLE_PAGE_SIZE = 100;
export const DEFAULT_DATA_TABLE_PAGE_SIZES = [10, 20, 50] as const;

export type SortDirection = "asc" | "desc";

export type DataTableQuery = {
  search: string;
  page: number;
  pageSize: number;
  sort: string | null;
  direction: SortDirection;
  filters: Record<string, string>;
};

export type DataTableSortValue =
  | string
  | number
  | boolean
  | Date
  | null
  | undefined;

export type DataTableSearchParamsInput =
  | URLSearchParams
  | Record<string, string | string[] | undefined>;

export type DataTableQueryOptions = {
  defaultPageSize?: number;
  allowedPageSizes?: readonly number[];
  allowedSortIds?: readonly string[];
  allowedFilterKeys?: readonly string[];
  filterPrefix?: string;
};

export type PaginationItem = number | "ellipsis-start" | "ellipsis-end";

function readParamValue(params: DataTableSearchParamsInput, key: string): string {
  if (params instanceof URLSearchParams) {
    return params.get(key) ?? "";
  }

  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function getParamKeys(params: DataTableSearchParamsInput): string[] {
  if (params instanceof URLSearchParams) {
    return Array.from(new Set(params.keys()));
  }

  return Object.keys(params);
}

function parsePositiveInteger(value: string, fallback: number): number {
  const parsed = Number.parseInt(value, 10);

  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

export function parseDataTableSearchParams(
  params: DataTableSearchParamsInput,
  options: DataTableQueryOptions = {},
): DataTableQuery {
  const defaultPageSize = options.defaultPageSize ?? DEFAULT_DATA_TABLE_PAGE_SIZE;
  const pageSizeValue = readParamValue(params, DATA_TABLE_PARAM_NAMES.pageSize);
  const parsedPageSize = parsePositiveInteger(pageSizeValue, defaultPageSize);
  const allowedPageSizes = options.allowedPageSizes;

  const pageSize =
    allowedPageSizes && allowedPageSizes.length > 0
      ? allowedPageSizes.includes(parsedPageSize)
        ? parsedPageSize
        : allowedPageSizes.includes(defaultPageSize)
          ? defaultPageSize
          : allowedPageSizes[0]
      : Math.min(parsedPageSize, MAX_DATA_TABLE_PAGE_SIZE);

  const page = parsePositiveInteger(
    readParamValue(params, DATA_TABLE_PARAM_NAMES.page),
    1,
  );

  const rawSort = readParamValue(params, DATA_TABLE_PARAM_NAMES.sort).trim();
  const sort =
    rawSort &&
    (!options.allowedSortIds || options.allowedSortIds.includes(rawSort))
      ? rawSort
      : null;

  const direction: SortDirection =
    readParamValue(params, DATA_TABLE_PARAM_NAMES.direction) === "desc"
      ? "desc"
      : "asc";

  const search = readParamValue(params, DATA_TABLE_PARAM_NAMES.search)
    .trim()
    .slice(0, 200);

  const filterPrefix = options.filterPrefix ?? DATA_TABLE_PARAM_NAMES.filterPrefix;
  const filters: Record<string, string> = {};
  const filterKeys =
    options.allowedFilterKeys ??
    getParamKeys(params)
      .filter((key) => key.startsWith(filterPrefix))
      .map((key) => key.slice(filterPrefix.length));

  for (const filterKey of filterKeys) {
    if (!filterKey) {
      continue;
    }

    const value = readParamValue(params, `${filterPrefix}${filterKey}`)
      .trim()
      .slice(0, 100);

    if (value) {
      filters[filterKey] = value;
    }
  }

  return {
    search,
    page,
    pageSize,
    sort,
    direction,
    filters,
  };
}

export function writeDataTableQueryToSearchParams(
  params: URLSearchParams,
  query: DataTableQuery,
  options: DataTableQueryOptions = {},
): URLSearchParams {
  const defaultPageSize = options.defaultPageSize ?? DEFAULT_DATA_TABLE_PAGE_SIZE;
  const filterPrefix = options.filterPrefix ?? DATA_TABLE_PARAM_NAMES.filterPrefix;

  const setOrDelete = (key: string, value: string | null) => {
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
  };

  setOrDelete(DATA_TABLE_PARAM_NAMES.search, query.search.trim() || null);
  setOrDelete(DATA_TABLE_PARAM_NAMES.page, query.page > 1 ? String(query.page) : null);
  setOrDelete(
    DATA_TABLE_PARAM_NAMES.pageSize,
    query.pageSize !== defaultPageSize ? String(query.pageSize) : null,
  );
  setOrDelete(DATA_TABLE_PARAM_NAMES.sort, query.sort || null);
  setOrDelete(
    DATA_TABLE_PARAM_NAMES.direction,
    query.sort ? query.direction : null,
  );

  for (const key of Array.from(params.keys())) {
    if (key.startsWith(filterPrefix)) {
      params.delete(key);
    }
  }

  for (const [key, value] of Object.entries(query.filters)) {
    const trimmed = value.trim();
    if (trimmed) {
      params.set(`${filterPrefix}${key}`, trimmed);
    }
  }

  return params;
}

export function buildDataTableSearchParams(
  query: DataTableQuery,
  options: DataTableQueryOptions = {},
  base?: URLSearchParams | string,
): URLSearchParams {
  const params =
    base instanceof URLSearchParams
      ? new URLSearchParams(base.toString())
      : new URLSearchParams(base ?? "");

  return writeDataTableQueryToSearchParams(params, query, options);
}

export function createDefaultDataTableQuery(
  options: DataTableQueryOptions = {},
): DataTableQuery {
  return {
    search: "",
    page: 1,
    pageSize: options.defaultPageSize ?? DEFAULT_DATA_TABLE_PAGE_SIZE,
    sort: null,
    direction: "asc",
    filters: {},
  };
}

export function withDataTableSearch(
  query: DataTableQuery,
  search: string,
): DataTableQuery {
  return { ...query, search, page: 1 };
}

export function withDataTableFilter(
  query: DataTableQuery,
  key: string,
  value: string,
): DataTableQuery {
  const filters = { ...query.filters };

  if (value.trim()) {
    filters[key] = value.trim();
  } else {
    delete filters[key];
  }

  return { ...query, filters, page: 1 };
}

export function withDataTableSort(
  query: DataTableQuery,
  columnId: string,
): DataTableQuery {
  if (query.sort === columnId) {
    return {
      ...query,
      direction: query.direction === "asc" ? "desc" : "asc",
      page: 1,
    };
  }

  return { ...query, sort: columnId, direction: "asc", page: 1 };
}

export function withDataTablePage(
  query: DataTableQuery,
  page: number,
): DataTableQuery {
  return { ...query, page: Math.max(1, Math.floor(page)) };
}

export function withDataTablePageSize(
  query: DataTableQuery,
  pageSize: number,
): DataTableQuery {
  return { ...query, pageSize: Math.max(1, Math.floor(pageSize)), page: 1 };
}

export function resetDataTableQuery(query: DataTableQuery): DataTableQuery {
  return {
    ...createDefaultDataTableQuery({ defaultPageSize: query.pageSize }),
  };
}

export function compareDataTableValues(
  a: DataTableSortValue,
  b: DataTableSortValue,
  direction: SortDirection = "asc",
): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";

  if (aEmpty && bEmpty) {
    return 0;
  }

  if (aEmpty) {
    return 1;
  }

  if (bEmpty) {
    return -1;
  }

  let result: number;

  if (a instanceof Date && b instanceof Date) {
    result = a.getTime() - b.getTime();
  } else if (typeof a === "number" && typeof b === "number") {
    result = a - b;
  } else if (typeof a === "boolean" && typeof b === "boolean") {
    result = Number(a) - Number(b);
  } else {
    result = String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  return direction === "desc" ? -result : result;
}

function defaultSearchValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value);
  }

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(defaultSearchValue).join(" ");
  }

  if (typeof value === "object") {
    return Object.values(value).map(defaultSearchValue).join(" ");
  }

  return "";
}

export type ApplyDataTableQueryOptions<TData> = {
  getSearchValue?: (row: TData) => string;
  filterValues?: Record<string, (row: TData) => DataTableSortValue>;
  getSortValue?: (row: TData) => DataTableSortValue;
};

export type DataTableQueryResult<TData> = {
  rows: TData[];
  totalCount: number;
  page: number;
  pageCount: number;
};

export function applyDataTableQuery<TData>(
  rows: readonly TData[],
  query: DataTableQuery,
  options: ApplyDataTableQueryOptions<TData> = {},
): DataTableQueryResult<TData> {
  let filtered = [...rows];

  const search = query.search.trim().toLowerCase();
  if (search) {
    const getSearchValue = options.getSearchValue;
    filtered = filtered.filter((row) =>
      String(getSearchValue ? getSearchValue(row) : defaultSearchValue(row))
        .toLowerCase()
        .includes(search),
    );
  }

  for (const [key, value] of Object.entries(query.filters)) {
    const expected = value.trim().toLowerCase();
    const accessor = options.filterValues?.[key];

    if (!expected || !accessor) {
      continue;
    }

    filtered = filtered.filter(
      (row) =>
        String(accessor(row) ?? "").trim().toLowerCase() === expected,
    );
  }

  if (query.sort && options.getSortValue) {
    const getSortValue = options.getSortValue;
    filtered.sort((a, b) =>
      compareDataTableValues(
        getSortValue(a),
        getSortValue(b),
        query.direction,
      ),
    );
  }

  const totalCount = filtered.length;
  const pageSize = Math.max(1, query.pageSize);
  const pageCount = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(1, query.page), pageCount);
  const start = (page - 1) * pageSize;

  return {
    rows: filtered.slice(start, start + pageSize),
    totalCount,
    page,
    pageCount,
  };
}

export function getPaginationItems(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PaginationItem[] {
  const total = Math.max(1, Math.floor(totalPages));
  const current = Math.min(Math.max(1, Math.floor(currentPage)), total);
  const siblings = Math.max(0, Math.floor(siblingCount));
  const maxVisible = siblings * 2 + 5;

  if (total <= maxVisible) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const leftSibling = Math.max(current - siblings, 1);
  const rightSibling = Math.min(current + siblings, total);
  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < total - 2;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftRange = Array.from(
      { length: 3 + siblings * 2 },
      (_, index) => index + 1,
    );
    return [...leftRange, "ellipsis-end", total];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightRange = Array.from(
      { length: 3 + siblings * 2 },
      (_, index) => total - (3 + siblings * 2) + 1 + index,
    );
    return [1, "ellipsis-start", ...rightRange];
  }

  const middleRange = Array.from(
    { length: rightSibling - leftSibling + 1 },
    (_, index) => leftSibling + index,
  );

  return [1, "ellipsis-start", ...middleRange, "ellipsis-end", total];
}
