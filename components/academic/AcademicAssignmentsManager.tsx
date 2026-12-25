"use client";

import { Plus, Trash2, UserRoundCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  createClassAssignmentAction,
  createTeacherAssignmentAction,
  deleteClassAssignmentAction,
  deleteTeacherAssignmentAction,
} from "@/lib/academic/actions";
import type { AcademicFormState } from "@/lib/academic/action-state";
import {
  CONTROL_CLASS_NAME,
  type AcademicClassOption,
  type AcademicSectionOption,
  type AcademicSubjectOption,
  type AcademicTeacherOption,
} from "@/lib/academic/types";

export type ClassAssignmentTableRow = {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

export type TeacherAssignmentTableRow = {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  classId: string;
  className: string;
  academicSessionName: string;
  sectionId: string;
  sectionName: string;
};

type ManagerProps = {
  classAssignments: ClassAssignmentTableRow[];
  teacherAssignments: TeacherAssignmentTableRow[];
  teachers: AcademicTeacherOption[];
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  subjects: AcademicSubjectOption[];
  canManage: boolean;
};

function TeacherSelect({
  teachers,
  pending,
  error,
}: {
  teachers: AcademicTeacherOption[];
  pending: boolean;
  error?: string;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor="assignment-teacher">Teacher</Label>
      <select
        id="assignment-teacher"
        name="teacherId"
        defaultValue={teachers[0]?.id ?? ""}
        required
        disabled={pending || teachers.length === 0}
        aria-invalid={error ? true : undefined}
        className={CONTROL_CLASS_NAME}
      >
        {teachers.length === 0 ? (
          <option value="">No teachers available</option>
        ) : null}
        {teachers.map((teacher) => (
          <option key={teacher.id} value={teacher.id}>
            {teacher.name} ({teacher.email})
          </option>
        ))}
      </select>
      <FieldError message={error} />
    </div>
  );
}

function ClassSectionSelects({
  classes,
  sections,
  pending,
  state,
}: {
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  pending: boolean;
  state: AcademicFormState;
}) {
  const [classId, setClassId] = useState(classes[0]?.id ?? "");
  const [sectionId, setSectionId] = useState(
    sections.find((section) => section.classId === classes[0]?.id)?.id ?? "",
  );

  const classSections = sections.filter(
    (section) => section.classId === classId,
  );
  const effectiveSectionId = classSections.some(
    (section) => section.id === sectionId,
  )
    ? sectionId
    : (classSections[0]?.id ?? "");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="assignment-class">Class</Label>
        <select
          id="assignment-class"
          name="classId"
          value={classId}
          onChange={(event) => {
            const nextClassId = event.target.value;
            setClassId(nextClassId);
            setSectionId(
              sections.find((section) => section.classId === nextClassId)?.id ??
                "",
            );
          }}
          required
          disabled={pending || classes.length === 0}
          aria-invalid={state.fieldErrors?.classId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {classes.length === 0 ? (
            <option value="">No classes available</option>
          ) : null}
          {classes.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} — {item.academicSessionName}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.classId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="assignment-section">Section</Label>
        <select
          id="assignment-section"
          name="sectionId"
          value={effectiveSectionId}
          onChange={(event) => setSectionId(event.target.value)}
          required
          disabled={pending || classSections.length === 0}
          aria-invalid={state.fieldErrors?.sectionId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {classSections.length === 0 ? (
            <option value="">No sections for this class</option>
          ) : null}
          {classSections.map((section) => (
            <option key={section.id} value={section.id}>
              {section.name}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.sectionId} />
      </div>
    </div>
  );
}

function ClassAssignmentFields({
  state,
  pending,
  teachers,
  classes,
  sections,
}: {
  state: AcademicFormState;
  pending: boolean;
  teachers: AcademicTeacherOption[];
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
}) {
  return (
    <>
      <TeacherSelect
        teachers={teachers}
        pending={pending}
        error={state.fieldErrors?.teacherId}
      />
      <ClassSectionSelects
        classes={classes}
        sections={sections}
        pending={pending}
        state={state}
      />
      <p className="text-xs text-muted-foreground">
        A class and section can have one class teacher at a time. Remove the
        existing assignment before assigning a different teacher.
      </p>
    </>
  );
}

function TeacherAssignmentFields({
  state,
  pending,
  teachers,
  subjects,
  classes,
  sections,
}: {
  state: AcademicFormState;
  pending: boolean;
  teachers: AcademicTeacherOption[];
  subjects: AcademicSubjectOption[];
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
}) {
  return (
    <>
      <TeacherSelect
        teachers={teachers}
        pending={pending}
        error={state.fieldErrors?.teacherId}
      />

      <div className="space-y-2">
        <Label htmlFor="teacher-assignment-subject">Subject</Label>
        <select
          id="teacher-assignment-subject"
          name="subjectId"
          defaultValue={subjects[0]?.id ?? ""}
          required
          disabled={pending || subjects.length === 0}
          aria-invalid={state.fieldErrors?.subjectId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {subjects.length === 0 ? (
            <option value="">No subjects available</option>
          ) : null}
          {subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name} ({subject.code})
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.subjectId} />
      </div>

      <ClassSectionSelects
        classes={classes}
        sections={sections}
        pending={pending}
        state={state}
      />
    </>
  );
}

export function AcademicAssignmentsManager({
  classAssignments,
  teacherAssignments,
  teachers,
  classes,
  sections,
  subjects,
  canManage,
}: ManagerProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"class" | "subject">("class");

  const activeSections = sections.filter((section) =>
    classes.some((item) => item.id === section.classId),
  );
  const hasRequiredOptions =
    teachers.length > 0 &&
    classes.length > 0 &&
    activeSections.length > 0;

  async function handleDelete(
    action: () => Promise<{ status: "success" | "error"; message: string }>,
  ) {
    const result = await action();

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const classColumns: Array<DataTableColumn<ClassAssignmentTableRow>> = [
    {
      id: "teacher",
      header: "Class teacher",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.teacherName}</p>
          <p className="text-xs text-muted-foreground">{row.teacherEmail}</p>
        </div>
      ),
      sortValue: (row) => row.teacherName,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">{row.sectionName}</Badge>,
      sortValue: (row) => row.sectionName,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
  ];

  if (canManage) {
    classColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <ConfirmDialog
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              aria-label={`Remove ${row.teacherName} as class teacher for ${row.className} ${row.sectionName}`}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          }
          title="Remove class teacher assignment?"
          description={`${row.teacherName} will no longer be the class teacher for ${row.className} — ${row.sectionName}.`}
          confirmLabel="Remove assignment"
          onConfirm={() =>
            handleDelete(() => deleteClassAssignmentAction(row.id))
          }
        />
      ),
    });
  }

  const subjectColumns: Array<DataTableColumn<TeacherAssignmentTableRow>> = [
    {
      id: "teacher",
      header: "Teacher",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.teacherName}</p>
          <p className="text-xs text-muted-foreground">{row.teacherEmail}</p>
        </div>
      ),
      sortValue: (row) => row.teacherName,
    },
    {
      id: "subject",
      header: "Subject",
      cell: (row) => (
        <div className="flex items-center gap-2">
          <span>{row.subjectName}</span>
          <Badge variant="outline">{row.subjectCode}</Badge>
        </div>
      ),
      sortValue: (row) => row.subjectName,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className,
      sortValue: (row) => row.className,
    },
    {
      id: "section",
      header: "Section",
      cell: (row) => <Badge variant="outline">{row.sectionName}</Badge>,
      sortValue: (row) => row.sectionName,
    },
    {
      id: "session",
      header: "Academic session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
  ];

  if (canManage) {
    subjectColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <ConfirmDialog
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-destructive hover:text-destructive"
              aria-label={`Remove ${row.teacherName} from ${row.subjectName} for ${row.className} ${row.sectionName}`}
            >
              <Trash2 aria-hidden="true" />
            </Button>
          }
          title="Remove subject teacher assignment?"
          description={`${row.teacherName} will no longer teach ${row.subjectName} for ${row.className} — ${row.sectionName}.`}
          confirmLabel="Remove assignment"
          onConfirm={() =>
            handleDelete(() => deleteTeacherAssignmentAction(row.id))
          }
        />
      ),
    });
  }

  const classTeacherFilter: DataTableFilter<ClassAssignmentTableRow> = {
    key: "section",
    label: "Section",
    allLabel: "All sections",
    options: activeSections.map((section) => ({
      label: `${section.className} — ${section.name}`,
      value: section.id,
    })),
    getValue: (row) => row.sectionId,
  };

  const subjectTeacherFilter: DataTableFilter<TeacherAssignmentTableRow> = {
    key: "subject",
    label: "Subject",
    allLabel: "All subjects",
    options: subjects.map((subject) => ({
      label: subject.name,
      value: subject.id,
    })),
    getValue: (row) => row.subjectId,
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Assignment types"
        className="inline-flex rounded-full border border-slate-200 bg-white p-1"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={tab === "class"}
          variant={tab === "class" ? "default" : "ghost"}
          size="sm"
          className="rounded-full"
          onClick={() => setTab("class")}
        >
          Class teachers
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={tab === "subject"}
          variant={tab === "subject" ? "default" : "ghost"}
          size="sm"
          className="rounded-full"
          onClick={() => setTab("subject")}
        >
          Subject teachers
        </Button>
      </div>

      {!hasRequiredOptions && canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Add at least one teacher, class, and section before creating
          assignments. To add teachers, create a teacher user account.
        </div>
      ) : null}

      {tab === "class" ? (
        <DataTable
          key="class-teachers"
          caption="Class teacher assignments"
          columns={classColumns}
          data={classAssignments}
          filters={[classTeacherFilter]}
          getRowId={(row) => row.id}
          getSearchValue={(row) =>
            [
              row.teacherName,
              row.teacherEmail,
              row.className,
              row.sectionName,
              row.academicSessionName,
            ].join(" ")
          }
          searchLabel="Search class teacher assignments"
          searchPlaceholder="Search teachers, classes, or sections..."
          toolbarActions={
            canManage ? (
              <AcademicFormDialog
                trigger={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!hasRequiredOptions}
                  >
                    <Plus aria-hidden="true" />
                    Assign class teacher
                  </Button>
                }
                title="Assign class teacher"
                description="Choose a teacher and the class and section they will supervise."
                submitLabel="Assign teacher"
                action={createClassAssignmentAction}
              >
                {(state, pending) => (
                  <ClassAssignmentFields
                    state={state}
                    pending={pending}
                    teachers={teachers}
                    classes={classes}
                    sections={activeSections}
                  />
                )}
              </AcademicFormDialog>
            ) : null
          }
          emptyState={
            <EmptyState
              icon={<UserRoundCheck aria-hidden="true" />}
              title="No class teachers assigned"
              description="Assign a teacher to a class and section to designate its class teacher."
            />
          }
        />
      ) : (
        <DataTable
          key="subject-teachers"
          caption="Subject teacher assignments"
          columns={subjectColumns}
          data={teacherAssignments}
          filters={[subjectTeacherFilter]}
          getRowId={(row) => row.id}
          getSearchValue={(row) =>
            [
              row.teacherName,
              row.teacherEmail,
              row.subjectName,
              row.subjectCode,
              row.className,
              row.sectionName,
              row.academicSessionName,
            ].join(" ")
          }
          searchLabel="Search subject teacher assignments"
          searchPlaceholder="Search teachers, subjects, or classes..."
          toolbarActions={
            canManage ? (
              <AcademicFormDialog
                trigger={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!hasRequiredOptions || subjects.length === 0}
                  >
                    <Plus aria-hidden="true" />
                    Assign subject teacher
                  </Button>
                }
                title="Assign subject teacher"
                description="Choose a teacher, subject, class, and section for a subject teaching assignment."
                submitLabel="Assign teacher"
                action={createTeacherAssignmentAction}
              >
                {(state, pending) => (
                  <TeacherAssignmentFields
                    state={state}
                    pending={pending}
                    teachers={teachers}
                    subjects={subjects}
                    classes={classes}
                    sections={activeSections}
                  />
                )}
              </AcademicFormDialog>
            ) : null
          }
          emptyState={
            <EmptyState
              icon={<UserRoundCheck aria-hidden="true" />}
              title="No subject teachers assigned"
              description="Assign teachers to subjects for specific classes and sections."
            />
          }
        />
      )}
    </div>
  );
}
