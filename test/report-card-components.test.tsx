import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StudentPortalSections } from "@/components/portal/StudentPortalSections";
import { ReportCard } from "@/components/results/ReportCard";
import type { PortalStudentRecord } from "@/lib/portal/queries";
import type { ReportCard as ReportCardRecord } from "@/lib/results/report-cards";

const EXAM_ID = "11111111-1111-4111-8111-111111111111";
const STUDENT_ID = "22222222-2222-4222-8222-222222222222";

const baseReportCard: ReportCardRecord = {
  resultId: "33333333-3333-4333-8333-333333333333",
  examId: EXAM_ID,
  examName: "Midterm Examination",
  examStatus: "completed",
  examStartDate: "2026-10-05",
  examEndDate: "2026-10-15",
  academicSessionName: "2026-2027",
  studentId: STUDENT_ID,
  studentName: "Sara Khan",
  admissionNumber: "ADM-2026-0001",
  className: "Grade 6",
  sectionName: "A",
  totalMarks: 200,
  obtainedMarks: 160,
  percentage: 80,
  grade: "A+",
  gradePoint: 4,
  status: "pass",
  publicationStatus: "published",
  publishedAt: "2026-10-12T10:30:00.000Z",
  updatedAt: "2026-10-12T10:30:00.000Z",
  subjects: [
    {
      id: "mark-1",
      subjectName: "Mathematics",
      subjectCode: "MATH",
      examDate: "2026-10-06",
      maxMarks: 100,
      passingMarks: 33,
      marksObtained: 85,
      isAbsent: false,
      remarks: "Strong work",
    },
    {
      id: "mark-2",
      subjectName: "English",
      subjectCode: "ENG",
      examDate: "2026-10-08",
      maxMarks: 100,
      passingMarks: 33,
      marksObtained: 0,
      isAbsent: true,
      remarks: null,
    },
  ],
};

describe("ReportCard", () => {
  it("renders student, exam, summary, publication, and subject details", () => {
    render(
      <ReportCard
        reportCard={baseReportCard}
        schoolName="EduSync 23"
        schoolCode="EDUSYNC23"
      />,
    );

    expect(screen.getByText("Midterm Examination")).toBeInTheDocument();
    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText("Admission ADM-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("Grade 6 · Section A")).toBeInTheDocument();
    expect(screen.getByText("EduSync 23 (EDUSYNC23)")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(screen.getByText(/Published Oct 12, 2026/)).toBeInTheDocument();
    expect(screen.getByText("160")).toBeInTheDocument();
    expect(screen.getByText("200")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByText("A+ (4)")).toBeInTheDocument();
    expect(screen.getByText("Mathematics")).toBeInTheDocument();
    expect(screen.getByText("MATH")).toBeInTheDocument();
    expect(screen.getByText("Strong work")).toBeInTheDocument();
    expect(screen.getByText("85 / 100")).toBeInTheDocument();
    expect(screen.getByText("English")).toBeInTheDocument();
    expect(screen.getAllByText("Pass").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Absent").length).toBeGreaterThan(0);
  });

  it("labels draft report cards and warns that learners cannot see them", () => {
    render(
      <ReportCard
        reportCard={{
          ...baseReportCard,
          publicationStatus: "draft",
          publishedAt: null,
        }}
        schoolName="EduSync 23"
        schoolCode="EDUSYNC23"
      />,
    );

    expect(screen.getByText("Draft")).toBeInTheDocument();
    expect(
      screen.getByText(
        /Students and parents cannot view it until the school publishes it/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Published Oct/)).not.toBeInTheDocument();
  });

  it("renders incomplete and empty subject states", () => {
    render(
      <ReportCard
        reportCard={{
          ...baseReportCard,
          status: "incomplete",
          grade: null,
          gradePoint: null,
          subjects: [],
        }}
        schoolName="EduSync 23"
        schoolCode="EDUSYNC23"
      />,
    );

    expect(
      screen.getByText(/did not have recorded marks/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No subject marks have been recorded/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Incomplete")).toBeInTheDocument();
  });
});

describe("StudentPortalSections report card links", () => {
  it("links each published result to the student's report card view", () => {
    const record: PortalStudentRecord = {
      profile: {
        id: STUDENT_ID,
        userId: "44444444-4444-4444-8444-444444444444",
        name: "Sara Khan",
        username: "sara.khan",
        email: "sara.khan@edusync23.local",
        admissionNumber: "ADM-2026-0001",
        className: "Grade 6",
        sectionName: "A",
        academicSessionName: "2026-2027",
        dateOfBirth: "2014-01-01",
        admissionDate: "2026-01-05",
        phone: null,
        address: null,
        status: "active",
      },
      attendance: {
        records: [],
        summary: { total: 0, present: 0, absent: 0, late: 0, excused: 0 },
      },
      results: [
        {
          id: "55555555-5555-4555-8555-555555555555",
          examId: EXAM_ID,
          examName: "Midterm Examination",
          examStartDate: "2026-10-05",
          examEndDate: "2026-10-15",
          totalMarks: 200,
          obtainedMarks: 160,
          percentage: 80,
          grade: "A+",
          gradePoint: 4,
          status: "pass",
        },
      ],
      marks: [],
      fees: [],
      payments: [],
    };

    render(<StudentPortalSections record={record} />);

    const links = screen.getAllByRole("link", {
      name: /View report card/i,
    });

    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute(
      "href",
      `/lists/result?examId=${EXAM_ID}&studentId=${STUDENT_ID}`,
    );
  });
});
