import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";

const navigationState = vi.hoisted(() => ({
  pathname: "/lists/records",
  searchParams: new URLSearchParams(),
  replace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => navigationState.pathname,
  useSearchParams: () => navigationState.searchParams,
  useRouter: () => ({
    replace: navigationState.replace,
    push: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

type RecordRow = {
  id: number;
  name: string;
  grade: number;
  city: string;
};

const records: RecordRow[] = [
  { id: 1, name: "Alice", grade: 2, city: "Dhaka" },
  { id: 2, name: "Bob", grade: 1, city: "Sylhet" },
  { id: 3, name: "Cara", grade: 2, city: "Dhaka" },
  { id: 4, name: "David", grade: 3, city: "Chattogram" },
  { id: 5, name: "Eve", grade: 1, city: "Sylhet" },
  { id: 6, name: "Frank", grade: 3, city: "Dhaka" },
  { id: 7, name: "Grace", grade: 2, city: "Chattogram" },
];

const columns: Array<DataTableColumn<RecordRow>> = [
  {
    id: "name",
    header: "Name",
    cell: (row) => row.name,
    sortValue: (row) => row.name,
  },
  {
    id: "grade",
    header: "Grade",
    cell: (row) => row.grade,
    sortValue: (row) => row.grade,
  },
  {
    id: "city",
    header: "City",
    cell: (row) => row.city,
  },
];

const filters: Array<DataTableFilter<RecordRow>> = [
  {
    key: "grade",
    label: "Grade",
    allLabel: "All grades",
    options: [
      { label: "Grade 1", value: "1" },
      { label: "Grade 2", value: "2" },
      { label: "Grade 3", value: "3" },
    ],
    getValue: (row) => String(row.grade),
  },
];

function renderTable(props: Partial<React.ComponentProps<typeof DataTable<RecordRow>>> = {}) {
  return render(
    <DataTable
      caption="Records"
      columns={columns}
      data={records}
      filters={filters}
      getRowId={(row) => String(row.id)}
      getSearchValue={(row) => `${row.name} ${row.city}`}
      searchLabel="Search records"
      defaultPageSize={5}
      pageSizeOptions={[5, 10]}
      {...props}
    />,
  );
}

describe("DataTable", () => {
  beforeEach(() => {
    navigationState.searchParams = new URLSearchParams();
    navigationState.replace.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("applies search, filter, sort, and pagination from the URL", () => {
    navigationState.searchParams = new URLSearchParams({
      q: "a",
      filter_grade: "2",
      sort: "name",
      dir: "desc",
      pageSize: "5",
    });

    renderTable();

    expect(screen.getByText("Grace")).toBeInTheDocument();
    expect(screen.getByText("Cara")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.queryByText("Bob")).not.toBeInTheDocument();
    expect(screen.queryByText("David")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–3 of 3")).toBeInTheDocument();

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent("Grace");
    expect(rows[1]).toHaveTextContent("Cara");
    expect(rows[2]).toHaveTextContent("Alice");
  });

  it("updates the URL when clicking a sortable column", async () => {
    const user = userEvent.setup();
    renderTable();

    await user.click(screen.getByRole("button", { name: "Name" }));

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?sort=name&dir=asc",
      { scroll: false },
    );
  });

  it("toggles sort direction from the current URL state", async () => {
    const user = userEvent.setup();
    navigationState.searchParams = new URLSearchParams({
      sort: "name",
      dir: "asc",
    });
    renderTable();

    const nameHeader = screen.getByRole("columnheader", { name: "Name" });
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");

    await user.click(screen.getByRole("button", { name: "Name" }));

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?sort=name&dir=desc",
      { scroll: false },
    );
  });

  it("updates the URL when changing a filter and resets the page", async () => {
    const user = userEvent.setup();
    navigationState.searchParams = new URLSearchParams({ page: "2" });
    renderTable();

    await user.selectOptions(screen.getByLabelText("Grade"), "2");

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?filter_grade=2",
      { scroll: false },
    );
  });

  it("debounces search input into the URL", () => {
    vi.useFakeTimers();
    renderTable();

    fireEvent.change(screen.getByLabelText("Search records"), {
      target: { value: "  bob  " },
    });

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?q=bob",
      { scroll: false },
    );
  });

  it("updates the URL when changing pages and page size", async () => {
    const user = userEvent.setup();
    renderTable();

    expect(screen.getByText("Showing 1–5 of 7")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Go to page 2" }));
    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?page=2",
      { scroll: false },
    );

    await user.selectOptions(screen.getByLabelText("Rows per page"), "10");
    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?pageSize=10",
      { scroll: false },
    );
  });

  it("renders custom empty state and resets active query", async () => {
    const user = userEvent.setup();
    navigationState.searchParams = new URLSearchParams({ q: "missing" });
    renderTable({ emptyState: <p>Nothing matched.</p> });

    expect(screen.getByText("Nothing matched.")).toBeInTheDocument();
    expect(screen.getByText("No results")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset" }));

    await waitFor(() =>
      expect(navigationState.replace).toHaveBeenCalledWith(
        "/lists/records",
        { scroll: false },
      ),
    );
  });

  it("does not locally filter or paginate in server-side mode", async () => {
    const user = userEvent.setup();
    navigationState.searchParams = new URLSearchParams({
      q: "no-local-match",
      page: "2",
    });

    renderTable({
      data: records.slice(0, 2),
      defaultPageSize: 10,
      pageSizeOptions: [10, 20],
      serverSide: true,
      totalCount: 25,
    });

    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Showing 11–20 of 25")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Grade" }));
    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/records?q=no-local-match&sort=grade&dir=asc",
      { scroll: false },
    );
  });
});
