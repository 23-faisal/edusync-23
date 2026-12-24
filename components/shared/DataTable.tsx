"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  applyDataTableQuery,
  buildDataTableSearchParams,
  DEFAULT_DATA_TABLE_PAGE_SIZES,
  getPaginationItems,
  parseDataTableSearchParams,
  resetDataTableQuery,
  withDataTableFilter,
  withDataTablePage,
  withDataTablePageSize,
  withDataTableSearch,
  withDataTableSort,
  writeDataTableQueryToSearchParams,
  type DataTableQuery,
  type DataTableSortValue,
} from "@/lib/data-table";
import { cn } from "@/lib/utils";

export type DataTableColumn<TData> = {
  id: string;
  header: ReactNode;
  cell: (row: TData) => ReactNode;
  sortValue?: (row: TData) => DataTableSortValue;
  align?: "left" | "center" | "right";
  className?: string;
  headerClassName?: string;
};

export type DataTableFilter<TData> = {
  key: string;
  label: string;
  allLabel?: string;
  options: Array<{ label: string; value: string }>;
  getValue?: (row: TData) => DataTableSortValue;
};

export type DataTableProps<TData> = {
  columns: Array<DataTableColumn<TData>>;
  data: TData[];
  getRowId: (row: TData) => string;
  getSearchValue?: (row: TData) => string;
  filters?: Array<DataTableFilter<TData>>;
  searchable?: boolean;
  searchLabel?: string;
  searchPlaceholder?: string;
  pageSizeOptions?: readonly number[];
  defaultPageSize?: number;
  serverSide?: boolean;
  totalCount?: number;
  isLoading?: boolean;
  emptyState?: ReactNode;
  toolbarActions?: ReactNode;
  caption?: string;
  className?: string;
};

function getAlignmentClass(align: DataTableColumn<unknown>["align"]) {
  if (align === "right") {
    return "text-right";
  }

  if (align === "center") {
    return "text-center";
  }

  return undefined;
}

function getSelectClassName(className?: string) {
  return cn(
    "h-9 rounded-4xl border border-input bg-white px-3 text-sm text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
    className,
  );
}

export function DataTable<TData>({
  columns,
  data,
  getRowId,
  getSearchValue,
  filters = [],
  searchable = true,
  searchLabel = "Search",
  searchPlaceholder = "Search...",
  pageSizeOptions = DEFAULT_DATA_TABLE_PAGE_SIZES,
  defaultPageSize = DEFAULT_DATA_TABLE_PAGE_SIZES[0],
  serverSide = false,
  totalCount: totalCountProp,
  isLoading = false,
  emptyState,
  toolbarActions,
  caption,
  className,
}: DataTableProps<TData>) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const allowedSortIds = columns
    .filter((column) => Boolean(column.sortValue))
    .map((column) => column.id);
  const allowedFilterKeys = filters.map((filter) => filter.key);
  const query = parseDataTableSearchParams(searchParams, {
    defaultPageSize,
    allowedPageSizes: pageSizeOptions,
    allowedSortIds,
    allowedFilterKeys,
  });
  const [searchDraft, setSearchDraft] = useState({
    value: query.search,
    querySearch: query.search,
  });
  const searchInput =
    searchDraft.querySearch === query.search
      ? searchDraft.value
      : query.search;

  const commitQuery = useCallback(
    (nextQuery: DataTableQuery) => {
      const params = new URLSearchParams(searchParams.toString());
      writeDataTableQueryToSearchParams(params, nextQuery, {
        defaultPageSize,
      });
      const queryString = params.toString();
      const href = queryString ? `${pathname}?${queryString}` : pathname;

      startTransition(() => {
        router.replace(href, { scroll: false });
      });
    },
    [defaultPageSize, pathname, router, searchParams],
  );

  useEffect(() => {
    const nextSearch = searchInput.trim();

    if (nextSearch === query.search) {
      return;
    }

    const timeout = window.setTimeout(() => {
      commitQuery(withDataTableSearch(query, nextSearch));
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [commitQuery, query, searchInput]);

  const sortColumn = query.sort
    ? columns.find((column) => column.id === query.sort && column.sortValue)
    : undefined;
  const filterValues: Record<string, (row: TData) => DataTableSortValue> = {};

  for (const filter of filters) {
    if (filter.getValue) {
      filterValues[filter.key] = filter.getValue;
    }
  }

  const clientResult = serverSide
    ? null
    : applyDataTableQuery(data, query, {
        getSearchValue,
        filterValues,
        getSortValue: sortColumn?.sortValue,
      });

  const totalCount = serverSide
    ? (totalCountProp ?? data.length)
    : (clientResult?.totalCount ?? 0);
  const pageCount = Math.max(1, Math.ceil(totalCount / query.pageSize));
  const currentPage = Math.min(query.page, pageCount);
  const rows = serverSide ? data : (clientResult?.rows ?? []);
  const isBusy = isLoading || isPending;
  const hasActiveQuery =
    Boolean(query.search) ||
    Object.keys(query.filters).length > 0 ||
    Boolean(query.sort);
  const rangeStart =
    totalCount === 0 ? 0 : (currentPage - 1) * query.pageSize + 1;
  const rangeEnd = Math.min(currentPage * query.pageSize, totalCount);

  function handleSort(columnId: string) {
    commitQuery(withDataTableSort(query, columnId));
  }

  function handleFilterChange(key: string, value: string) {
    commitQuery(withDataTableFilter(query, key, value));
  }

  function handlePageChange(page: number) {
    commitQuery(withDataTablePage(query, page));
  }

  function handlePageSizeChange(pageSize: number) {
    commitQuery(withDataTablePageSize(query, pageSize));
  }

  function handleReset() {
    setSearchDraft({ value: "", querySearch: query.search });
    commitQuery(resetDataTableQuery(query));
  }

  function getPageHref(page: number) {
    const params = buildDataTableSearchParams(
      withDataTablePage(query, page),
      { defaultPageSize },
    );
    const queryString = params.toString();
    return queryString ? `${pathname}?${queryString}` : pathname;
  }

  return (
    <div className={cn("space-y-4", className)} aria-busy={isBusy}>
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
            {searchable ? (
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={searchInput}
                  onChange={(event) =>
                    setSearchDraft({
                      value: event.target.value,
                      querySearch: query.search,
                    })
                  }
                  placeholder={searchPlaceholder}
                  aria-label={searchLabel}
                  className="bg-white pl-9"
                />
              </div>
            ) : null}

            {filters.map((filter) => (
              <label key={filter.key} className="flex items-center gap-2">
                <span className="sr-only">{filter.label}</span>
                <select
                  aria-label={filter.label}
                  value={query.filters[filter.key] ?? ""}
                  onChange={(event) =>
                    handleFilterChange(filter.key, event.target.value)
                  }
                  className={getSelectClassName("w-full sm:w-auto")}
                >
                  <option value="">
                    {filter.allLabel ?? `All ${filter.label.toLowerCase()}`}
                  </option>
                  {filter.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {toolbarActions}
            {hasActiveQuery ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleReset}
              >
                <X aria-hidden="true" />
                Reset
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {!isLoading && rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          {emptyState ?? (
            <EmptyState
              title={hasActiveQuery ? "No matching results" : "No data yet"}
              description={
                hasActiveQuery
                  ? "Try adjusting your search or filters."
                  : "There is nothing to display here yet."
              }
              action={
                hasActiveQuery ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleReset}
                  >
                    Clear filters
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <Table aria-label={caption ?? "Data table"}>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                {columns.map((column) => {
                  const isSortable = Boolean(column.sortValue);
                  const isActiveSort = query.sort === column.id;
                  const ariaSort = isSortable
                    ? isActiveSort
                      ? query.direction === "asc"
                        ? "ascending"
                        : "descending"
                      : "none"
                    : undefined;

                  return (
                    <TableHead
                      key={column.id}
                      aria-sort={ariaSort}
                      className={cn(
                        getAlignmentClass(column.align),
                        column.headerClassName,
                      )}
                    >
                      {isSortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(column.id)}
                          className="inline-flex items-center gap-1.5 rounded-md font-medium transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {column.header}
                          {isActiveSort ? (
                            query.direction === "asc" ? (
                              <ArrowUp className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowDown
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            )
                          ) : (
                            <ArrowUpDown
                              className="size-3.5 opacity-50"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading
                ? Array.from({
                    length: Math.min(Math.max(query.pageSize, 1), 5),
                  }).map((_, rowIndex) => (
                    <TableRow key={`loading-row-${rowIndex}`}>
                      {columns.map((column, columnIndex) => (
                        <TableCell key={`loading-cell-${column.id}`}>
                          <Skeleton
                            className={cn(
                              "h-4",
                              columnIndex === 0 ? "w-3/4" : "w-full",
                            )}
                          />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : rows.map((row) => (
                    <TableRow key={getRowId(row)}>
                      {columns.map((column) => (
                        <TableCell
                          key={column.id}
                          className={cn(
                            getAlignmentClass(column.align),
                            column.className,
                          )}
                        >
                          {column.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {totalCount === 0
            ? "No results"
            : `Showing ${rangeStart}–${rangeEnd} of ${totalCount}`}
        </p>

        <div className="flex flex-col items-center gap-3 sm:flex-row">
          {pageSizeOptions.length > 1 ? (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Rows per page</span>
              <select
                aria-label="Rows per page"
                value={query.pageSize}
                onChange={(event) =>
                  handlePageSizeChange(Number(event.target.value))
                }
                className={getSelectClassName("h-8 px-2")}
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {pageCount > 1 ? (
            <Pagination className="mx-0 w-auto justify-start">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href={getPageHref(Math.max(1, currentPage - 1))}
                    aria-disabled={currentPage <= 1}
                    tabIndex={currentPage <= 1 ? -1 : undefined}
                    className={
                      currentPage <= 1 ? "pointer-events-none opacity-50" : ""
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (currentPage > 1) {
                        handlePageChange(currentPage - 1);
                      }
                    }}
                  />
                </PaginationItem>

                {getPaginationItems(currentPage, pageCount).map((item) =>
                  typeof item === "number" ? (
                    <PaginationItem key={item}>
                      <PaginationLink
                        href={getPageHref(item)}
                        isActive={item === currentPage}
                        aria-label={`Go to page ${item}`}
                        onClick={(event) => {
                          event.preventDefault();
                          handlePageChange(item);
                        }}
                      >
                        {item}
                      </PaginationLink>
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={item}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ),
                )}

                <PaginationItem>
                  <PaginationNext
                    href={getPageHref(Math.min(pageCount, currentPage + 1))}
                    aria-disabled={currentPage >= pageCount}
                    tabIndex={currentPage >= pageCount ? -1 : undefined}
                    className={
                      currentPage >= pageCount
                        ? "pointer-events-none opacity-50"
                        : ""
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (currentPage < pageCount) {
                        handlePageChange(currentPage + 1);
                      }
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default DataTable;
