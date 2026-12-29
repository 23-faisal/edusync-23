import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  AttendanceStatisticsPanel,
  ParentAttendanceStatisticsPanel,
  PlatformAttendanceStatisticsPanel,
} from "@/components/attendance/AttendanceStatisticsPanel";
import type {
  AttendanceStatusCounts,
  ParentAttendanceStatistics,
  PlatformAttendanceStatistics,
} from "@/lib/attendance/statistics";

function counts(overrides: Partial<AttendanceStatusCounts> = {}): AttendanceStatusCounts {
  return {
    total: 0,
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
    attendanceRate: 0,
    ...overrides,
  };
}

describe("attendance statistics panels", () => {
  it("renders student and staff attendance summaries with rates", () => {
    render(
      <AttendanceStatisticsPanel
        student={counts({
          total: 10,
          present: 8,
          absent: 2,
          attendanceRate: 80,
        })}
        staff={counts({
          total: 4,
          present: 3,
          late: 1,
          attendanceRate: 75,
        })}
        studentLabel="Assigned student attendance"
        staffLabel="My staff attendance"
      />,
    );

    expect(screen.getByText("Assigned student attendance")).toBeInTheDocument();
    expect(screen.getByText("My staff attendance")).toBeInTheDocument();
    expect(screen.getByText("Attendance rate: 80%")).toBeInTheDocument();
    expect(screen.getByText("Attendance rate: 75%")).toBeInTheDocument();
    expect(screen.getAllByText("10")).toHaveLength(1);
    expect(screen.getAllByText("2")).toHaveLength(1);
  });

  it("renders a personal single-summary panel without staff statistics", () => {
    render(
      <AttendanceStatisticsPanel
        student={counts({
          total: 3,
          present: 2,
          absent: 1,
          attendanceRate: 66.7,
        })}
        title="My attendance summary"
        studentLabel="My attendance"
      />,
    );

    expect(screen.getByText("My attendance summary")).toBeInTheDocument();
    expect(screen.getByText("My attendance")).toBeInTheDocument();
    expect(screen.getByText("Attendance rate: 66.7%")).toBeInTheDocument();
    expect(screen.queryByText("Staff attendance")).not.toBeInTheDocument();
  });

  it("renders parent linked-child attendance and the empty state", () => {
    const statistics: ParentAttendanceStatistics = {
      totals: counts({
        total: 4,
        present: 3,
        absent: 1,
        attendanceRate: 75,
      }),
      children: [
        {
          studentId: "11111111-1111-4111-8111-111111111111",
          studentName: "Sara Khan",
          admissionNumber: "ADM-2026-0001",
          className: "Grade 1",
          sectionName: "A",
          summary: counts({
            total: 4,
            present: 3,
            absent: 1,
            attendanceRate: 75,
          }),
        },
      ],
    };

    const { rerender } = render(
      <ParentAttendanceStatisticsPanel statistics={statistics} />,
    );

    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText(/ADM-2026-0001/)).toBeInTheDocument();
    expect(screen.getByText("Overall rate: 75%")).toBeInTheDocument();

    rerender(
      <ParentAttendanceStatisticsPanel
        statistics={{ totals: counts(), children: [] }}
      />,
    );
    expect(screen.getByText("No linked children")).toBeInTheDocument();
  });

  it("renders platform school-level attendance rows", () => {
    const statistics: PlatformAttendanceStatistics = {
      totals: {
        schools: 1,
        student: counts({
          total: 5,
          present: 4,
          absent: 1,
          attendanceRate: 80,
        }),
        staff: counts({
          total: 2,
          present: 2,
          attendanceRate: 100,
        }),
      },
      schools: [
        {
          schoolId: "11111111-1111-4111-8111-111111111111",
          schoolName: "EduSync 23 Demo School",
          schoolCode: "EDUSYNC23",
          schoolStatus: "active",
          student: counts({
            total: 5,
            present: 4,
            absent: 1,
            attendanceRate: 80,
          }),
          staff: counts({
            total: 2,
            present: 2,
            attendanceRate: 100,
          }),
        },
      ],
    };

    render(<PlatformAttendanceStatisticsPanel statistics={statistics} />);

    expect(screen.getByText("Attendance across schools")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "EduSync 23 Demo School" }),
    ).toHaveAttribute(
      "href",
      "/super-admin/schools/11111111-1111-4111-8111-111111111111",
    );
    expect(screen.getByText("EDUSYNC23")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
