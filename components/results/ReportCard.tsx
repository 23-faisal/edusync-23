import { Award, CalendarRange, ClipboardList, UserRound } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAcademicDate } from "@/lib/academic/display";
import { formatMarksScore } from "@/lib/marks/display";
import {
  formatExamResultStatus,
  getExamResultStatusBadgeVariant,
} from "@/lib/portal/display";
import {
  formatResultGrade,
  formatResultPercentage,
  formatResultPublicationStatus,
  getResultPublicationBadgeVariant,
} from "@/lib/results/display";
import type { ReportCard as ReportCardRecord } from "@/lib/results/report-cards";
import { formatSchoolDateTime } from "@/lib/schools/display";

export function ReportCard({
  reportCard,
  schoolName,
  schoolCode,
}: {
  reportCard: ReportCardRecord;
  schoolName: string;
  schoolCode: string;
}) {
  const isDraft = reportCard.publicationStatus !== "published";

  return (
    <Card className="bg-white">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Report card
            </p>
            <CardTitle className="flex items-center gap-2 text-xl">
              <ClipboardList className="size-5" aria-hidden="true" />
              {reportCard.examName}
            </CardTitle>
            <CardDescription>
              {reportCard.academicSessionName} ·{" "}
              {formatAcademicDate(reportCard.examStartDate)} –{" "}
              {formatAcademicDate(reportCard.examEndDate)}
            </CardDescription>
            <p className="text-xs text-muted-foreground">
              {schoolName} ({schoolCode})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={getResultPublicationBadgeVariant(
                reportCard.publicationStatus,
              )}
            >
              {formatResultPublicationStatus(reportCard.publicationStatus)}
            </Badge>
            <Badge variant={getExamResultStatusBadgeVariant(reportCard.status)}>
              {formatExamResultStatus(reportCard.status)}
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="flex items-center gap-1.5 font-medium">
            <UserRound className="size-4 text-muted-foreground" aria-hidden="true" />
            {reportCard.studentName}
          </span>
          <Badge variant="outline">
            Admission {reportCard.admissionNumber}
          </Badge>
          <span className="text-muted-foreground">
            {reportCard.className ?? "Unassigned"}
            {reportCard.sectionName
              ? ` · Section ${reportCard.sectionName}`
              : ""}
          </span>
          {reportCard.publishedAt ? (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarRange className="size-3.5" aria-hidden="true" />
              Published {formatSchoolDateTime(reportCard.publishedAt)}
            </span>
          ) : null}
        </div>

        {isDraft ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            This is a draft result. Students and parents cannot view it until
            the school publishes it.
          </p>
        ) : null}

        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Obtained marks
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {reportCard.obtainedMarks}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Total marks
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {reportCard.totalMarks}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Percentage
            </dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">
              {formatResultPercentage(reportCard.percentage)}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <dt className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Award className="size-3.5" aria-hidden="true" />
              Grade
            </dt>
            <dd className="mt-1 text-xl font-semibold">
              {formatResultGrade(reportCard.grade, reportCard.gradePoint)}
            </dd>
          </div>
        </dl>

        {reportCard.status === "incomplete" ? (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-muted-foreground">
            One or more scheduled subjects did not have recorded marks when
            this result was calculated.
          </p>
        ) : null}

        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-semibold">Subject marks</h3>
            <p className="text-xs text-muted-foreground">
              Subject-wise marks recorded for this examination.
            </p>
          </div>

          {reportCard.subjects.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Exam date</TableHead>
                  <TableHead>Max marks</TableHead>
                  <TableHead>Passing marks</TableHead>
                  <TableHead>Marks</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportCard.subjects.map((subject) => {
                  const passed =
                    !subject.isAbsent &&
                    subject.marksObtained >= subject.passingMarks;

                  return (
                    <TableRow key={subject.id}>
                      <TableCell>
                        <p className="font-medium">{subject.subjectName}</p>
                        <p className="text-xs text-muted-foreground">
                          {subject.subjectCode}
                        </p>
                        {subject.remarks ? (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {subject.remarks}
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        {formatAcademicDate(subject.examDate)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {subject.maxMarks}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {subject.passingMarks}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatMarksScore(
                          subject.marksObtained,
                          subject.isAbsent,
                          subject.maxMarks,
                        )}
                      </TableCell>
                      <TableCell>
                        {subject.isAbsent ? (
                          <Badge variant="destructive">Absent</Badge>
                        ) : (
                          <Badge variant={passed ? "default" : "destructive"}>
                            {passed ? "Pass" : "Fail"}
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <p className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-muted-foreground">
              No subject marks have been recorded for this examination yet.
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
