import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const calculateResultsAction = vi.hoisted(() => vi.fn());
const publishResultsAction = vi.hoisted(() => vi.fn());
const refresh = vi.hoisted(() => vi.fn());

vi.mock("@/lib/results/actions", () => ({
  calculateResultsAction,
  publishResultsAction,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

import { ResultsManager } from "@/components/results/ResultsManager";
import type { ResultsStudentRow } from "@/lib/results/types";

const EXAM_ID = "11111111-1111-4111-8111-111111111111";
const CLASS_ID = "22222222-2222-4222-8222-222222222222";
const SECTION_ID = "33333333-3333-4333-8333-333333333333";
const STUDENT_ONE_ID = "44444444-4444-4444-8444-444444444444";
const STUDENT_TWO_ID = "55555555-5555-4555-8555-555555555555";

const students: ResultsStudentRow[] = [
  {
    id: STUDENT_ONE_ID,
    userId: "66666666-6666-4666-8666-666666666666",
    name: "Sara Khan",
    admissionNumber: "ADM-2026-0001",
    result: {
      id: "77777777-7777-4777-8777-777777777777",
      totalMarks: 200,
      obtainedMarks: 160,
      percentage: 80,
      grade: "A+",
      gradePoint: 4,
      status: "pass",
      publicationStatus: "draft",
      publishedAt: null,
      publishedById: null,
      updatedAt: "2026-10-12T10:00:00.000Z",
    },
  },
  {
    id: STUDENT_TWO_ID,
    userId: "88888888-8888-4888-8888-888888888888",
    name: "Omar Khan",
    admissionNumber: "ADM-2026-0002",
    result: null,
  },
];

describe("ResultsManager", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    calculateResultsAction.mockResolvedValue({ status: "idle" });
    publishResultsAction.mockResolvedValue({ status: "idle" });
  });

  it("renders draft results and both calculation and publication actions", () => {
    const { container } = render(
      <ResultsManager
        examId={EXAM_ID}
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        students={students}
        canManage
        hasPublishedResults={false}
      />,
    );

    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText("Omar Khan")).toBeInTheDocument();
    expect(screen.getByText("160")).toBeInTheDocument();
    expect(screen.getByText("200")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("A+ (4)")).toBeInTheDocument();
    expect(screen.getByText("Pass")).toBeInTheDocument();
    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(screen.getByText("Not calculated")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Calculate drafts/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Publish results/i }),
    ).toBeInTheDocument();

    const hiddenValues = Array.from(
      container.querySelectorAll<HTMLInputElement>('input[type="hidden"]'),
    ).map((input) => [input.name, input.value]);
    expect(hiddenValues).toEqual(
      expect.arrayContaining([
        ["examId", EXAM_ID],
        ["classId", CLASS_ID],
        ["sectionId", SECTION_ID],
      ]),
    );
  });

  it("renders read-only results without management buttons", () => {
    render(
      <ResultsManager
        examId={EXAM_ID}
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        students={students}
        canManage={false}
        hasPublishedResults={false}
      />,
    );

    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Calculate drafts/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Publish results/i }),
    ).not.toBeInTheDocument();
  });

  it("hides management actions and shows the lock note for published sections", () => {
    const publishedStudents: ResultsStudentRow[] = [
      {
        ...students[0]!,
        result: {
          ...students[0]!.result!,
          publicationStatus: "published",
          publishedAt: "2026-10-12T10:30:00.000Z",
        },
      },
    ];

    render(
      <ResultsManager
        examId={EXAM_ID}
        classId={CLASS_ID}
        sectionId={SECTION_ID}
        students={publishedStudents}
        canManage
        hasPublishedResults
      />,
    );

    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText(/Published results are locked/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Calculate drafts/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Publish results/i }),
    ).not.toBeInTheDocument();
  });
});
