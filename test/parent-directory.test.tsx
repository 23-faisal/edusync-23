import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ParentsDirectoryTable,
  type ParentDirectoryRow,
} from "@/components/parents/ParentsDirectoryTable";

const navigationState = vi.hoisted(() => ({
  pathname: "/lists/parents",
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

const parents: ParentDirectoryRow[] = [
  {
    id: "parent-1",
    name: "Amina Khan",
    username: "parent.amina.khan.11111111",
    email: "parent.amina.khan.11111111@edusync23.parents.edusync23.local",
    userIsActive: true,
    phone: "+92 300 1000001",
    occupation: "Engineer",
    address: "12 School Street",
    children: [
      {
        id: "student-1",
        name: "Sara Khan",
        admissionNumber: "ADM-2026-0001",
        relationship: "mother",
        isPrimary: true,
      },
    ],
  },
  {
    id: "parent-2",
    name: "Bilal Ahmed",
    username: "parent.bilal.ahmed.22222222",
    email: "parent.bilal.ahmed.22222222@edusync23.parents.edusync23.local",
    userIsActive: true,
    phone: null,
    occupation: null,
    address: null,
    children: [],
  },
  {
    id: "parent-3",
    name: "Cara Khan",
    username: "parent.cara.khan.33333333",
    email: "parent.cara.khan.33333333@edusync23.parents.edusync23.local",
    userIsActive: false,
    phone: "+92 300 1000003",
    occupation: "Doctor",
    address: "3 Campus Road",
    children: [
      {
        id: "student-2",
        name: "Omar Khan",
        admissionNumber: "ADM-2026-0002",
        relationship: "guardian",
        isPrimary: false,
      },
    ],
  },
  {
    id: "parent-4",
    name: "Danish Ali",
    username: "parent.danish.ali.44444444",
    email: "parent.danish.ali.44444444@edusync23.parents.edusync23.local",
    userIsActive: true,
    phone: "+92 300 1000004",
    occupation: "Teacher",
    address: "4 Lake Road",
    children: [
      {
        id: "student-3",
        name: "Hina Ali",
        admissionNumber: "ADM-2026-0003",
        relationship: "father",
        isPrimary: true,
      },
    ],
  },
  {
    id: "parent-5",
    name: "Emaan Fatima",
    username: "parent.emaan.fatima.55555555",
    email: "parent.emaan.fatima.55555555@edusync23.parents.edusync23.local",
    userIsActive: true,
    phone: null,
    occupation: "Designer",
    address: null,
    children: [],
  },
  {
    id: "parent-6",
    name: "Farah Noor",
    username: "parent.farah.noor.66666666",
    email: "parent.farah.noor.66666666@edusync23.parents.edusync23.local",
    userIsActive: false,
    phone: "+92 300 1000006",
    occupation: "Lawyer",
    address: "6 Hill Road",
    children: [
      {
        id: "student-4",
        name: "Zain Noor",
        admissionNumber: "ADM-2026-0006",
        relationship: "mother",
        isPrimary: true,
      },
    ],
  },
  {
    id: "parent-7",
    name: "Ghulam Abbas",
    username: "parent.ghulam.abbas.77777777",
    email: "parent.ghulam.abbas.77777777@edusync23.parents.edusync23.local",
    userIsActive: true,
    phone: "+92 300 1000007",
    occupation: "Farmer",
    address: "7 River Road",
    children: [
      {
        id: "student-5",
        name: "Ayan Abbas",
        admissionNumber: "ADM-2026-0007",
        relationship: "father",
        isPrimary: false,
      },
    ],
  },
];

describe("ParentsDirectoryTable", () => {
  beforeEach(() => {
    navigationState.searchParams = new URLSearchParams();
    navigationState.replace.mockClear();
  });

  it("paginates parents and links to the next page", async () => {
    const user = userEvent.setup();
    render(<ParentsDirectoryTable parents={parents} />);

    expect(screen.getByText("Amina Khan")).toBeInTheDocument();
    expect(screen.getByText("Emaan Fatima")).toBeInTheDocument();
    expect(screen.queryByText("Farah Noor")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–5 of 7")).toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Go to page 2" }));

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/parents?page=2",
      { scroll: false },
    );
  });

  it("applies search and filters from the URL across parent and child data", () => {
    navigationState.searchParams = new URLSearchParams({
      q: "sara",
      filter_status: "active",
      filter_link: "linked",
      filter_primary: "yes",
    });

    render(<ParentsDirectoryTable parents={parents} />);

    expect(screen.getByText("Amina Khan")).toBeInTheDocument();
    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.queryByText("Bilal Ahmed")).not.toBeInTheDocument();
    expect(screen.queryByText("Cara Khan")).not.toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 1")).toBeInTheDocument();
  });

  it("matches linked student admission numbers and updates link-status filters", async () => {
    const user = userEvent.setup();
    navigationState.searchParams = new URLSearchParams({ q: "ADM-2026-0006" });

    render(<ParentsDirectoryTable parents={parents} />);

    expect(screen.getByText("Farah Noor")).toBeInTheDocument();
    expect(screen.queryByText("Amina Khan")).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Link status"), "unlinked");

    expect(navigationState.replace).toHaveBeenCalledWith(
      "/lists/parents?q=ADM-2026-0006&filter_link=unlinked",
      { scroll: false },
    );
  });
});
