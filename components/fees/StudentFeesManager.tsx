"use client";

import {
  CalendarPlus,
  CircleDollarSign,
  Plus,
  SquarePen,
  Trash2,
  Wallet,
} from "lucide-react";
import { useRouter } from "next/navigation";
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  assignStudentFeesAction,
  deleteStudentFeeAction,
  generateStudentFeesAction,
  updateStudentFeeAction,
} from "@/lib/fees/actions";
import {
  formatFeeAmount,
  formatFeeDueDate,
} from "@/lib/fees/display";
import type {
  FeeClassOption,
  FeeSessionOption,
  StudentFeeRow,
  StudentFeeStructureOption,
  StudentFeeStudentOption,
} from "@/lib/fees/types";
import {
  formatFeeStatus,
  getFeeStatusBadgeVariant,
} from "@/lib/portal/display";

function AssignFeesFields({
  state,
  pending,
  structures,
  students,
}: {
  state: AcademicFormState;
  pending: boolean;
  structures: StudentFeeStructureOption[];
  students: StudentFeeStudentOption[];
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="assign-student-fee-structure">Fee structure</Label>
        <select
          id="assign-student-fee-structure"
          name="feeStructureId"
          required
          defaultValue={structures[0]?.id ?? ""}
          disabled={pending}
          aria-invalid={state.fieldErrors?.feeStructureId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {structures.length === 0 ? (
            <option value="">No active fee structures available</option>
          ) : null}
          {structures.map((structure) => (
            <option key={structure.id} value={structure.id}>
              {structure.categoryName} · {structure.name} ·{" "}
              {structure.academicSessionName} ·{" "}
              {structure.className ?? "All classes"} ·{" "}
              {formatFeeAmount(structure.amount)}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.feeStructureId} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="assign-student-fee-due-date">Due date (optional)</Label>
          <Input
            id="assign-student-fee-due-date"
            name="dueDate"
            type="date"
            disabled={pending}
            aria-invalid={state.fieldErrors?.dueDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.dueDate} />
          <p className="text-xs text-muted-foreground">
            Leave blank to use the due date configured on the fee structure.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="assign-student-fee-discount">Discount (optional)</Label>
          <Input
            id="assign-student-fee-discount"
            name="discount"
            type="number"
            min={0}
            step="0.01"
            defaultValue="0"
            disabled={pending}
            aria-invalid={state.fieldErrors?.discount ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.discount} />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Students</Label>
        {students.length === 0 ? (
          <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
            No active students are available in this school.
          </p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto rounded-lg border p-2">
            {students.map((student) => (
              <label
                key={student.id}
                className="flex items-start gap-2 rounded-md px-1 py-1 text-sm"
              >
                <input
                  type="checkbox"
                  name="studentIds"
                  value={student.id}
                  disabled={pending}
                  className="mt-0.5 size-4 rounded border-slate-300 accent-primary"
                />
                <span>
                  <span className="block font-medium">{student.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {student.admissionNumber}
                    {student.className ? ` · ${student.className}` : ""}
                    {student.sectionName
                      ? ` · Section ${student.sectionName}`
                      : ""}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
        <FieldError message={state.fieldErrors?.studentIds} />
        <p className="text-xs text-muted-foreground">
          Select one or more active students. Existing assignments for the
          selected fee structure are skipped.
        </p>
      </div>
    </>
  );
}

function GenerateFeesFields({
  state,
  pending,
  sessions,
  classes,
}: {
  state: AcademicFormState;
  pending: boolean;
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
}) {
  const defaultSessionId =
    sessions.find((session) => session.isActive)?.id ??
    sessions[0]?.id ??
    "";

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="generate-student-fee-session">Academic session</Label>
        <select
          id="generate-student-fee-session"
          name="academicSessionId"
          required
          defaultValue={defaultSessionId}
          disabled={pending}
          aria-invalid={state.fieldErrors?.academicSessionId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {sessions.length === 0 ? (
            <option value="">No academic sessions available</option>
          ) : null}
          {sessions.map((session) => (
            <option key={session.id} value={session.id}>
              {session.name}
              {session.isActive ? " (active)" : ""}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.academicSessionId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="generate-student-fee-class">Class (optional)</Label>
        <select
          id="generate-student-fee-class"
          name="classId"
          defaultValue=""
          disabled={pending}
          aria-invalid={state.fieldErrors?.classId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          <option value="">All active students</option>
          {classes.map((classRow) => (
            <option key={classRow.id} value={classRow.id}>
              {classRow.name} · {classRow.academicSessionName}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.classId} />
        <p className="text-xs text-muted-foreground">
          Generates dues for active students using active fee structures in the
          selected session, including school-wide and matching class-specific
          structures. Already assigned dues are skipped.
        </p>
      </div>
    </>
  );
}

function EditStudentFeeFields({
  state,
  pending,
  fee,
}: {
  state: AcademicFormState;
  pending: boolean;
  fee: StudentFeeRow;
}) {
  const prefix = `student-fee-edit-${fee.id}`;

  return (
    <>
      <input type="hidden" name="id" value={fee.id} />

      <div className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
        <p className="font-medium">{fee.studentName}</p>
        <p className="text-xs text-muted-foreground">
          {fee.categoryName} · {fee.structureName} · {fee.academicSessionName}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-discount`}>Discount</Label>
        <Input
          id={`${prefix}-discount`}
          name="discount"
          type="number"
          min={0}
          step="0.01"
          defaultValue={fee.discount}
          disabled={pending}
          aria-invalid={state.fieldErrors?.discount ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.discount} />
        <p className="text-xs text-muted-foreground">
          Fee amount: {formatFeeAmount(fee.amountDue)}. A discount equal to the
          fee amount, or selecting Waived, marks the due as fully waived.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-due-date`}>Due date (optional)</Label>
        <Input
          id={`${prefix}-due-date`}
          name="dueDate"
          type="date"
          defaultValue={fee.dueDate ?? ""}
          disabled={pending}
          aria-invalid={state.fieldErrors?.dueDate ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.dueDate} />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-status`}>Status</Label>
        <select
          id={`${prefix}-status`}
          name="status"
          defaultValue={fee.status === "waived" ? "waived" : "pending"}
          disabled={pending}
          aria-invalid={state.fieldErrors?.status ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          <option value="pending">Pending</option>
          <option value="waived">Waived</option>
        </select>
        <FieldError message={state.fieldErrors?.status} />
      </div>
    </>
  );
}

export function StudentFeesManager({
  fees,
  students,
  structures,
  sessions,
  classes,
  canManage,
}: {
  fees: StudentFeeRow[];
  students: StudentFeeStudentOption[];
  structures: StudentFeeStructureOption[];
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const totalNetDue = fees.reduce((total, fee) => total + fee.netDue, 0);
  const totalPaid = fees.reduce((total, fee) => total + fee.paidAmount, 0);
  const totalOutstanding = fees.reduce((total, fee) => total + fee.balance, 0);
  const canAssignFees = structures.length > 0 && students.length > 0;
  const canGenerateFees = sessions.length > 0;

  async function handleDelete(id: string) {
    const result = await deleteStudentFeeAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<StudentFeeRow>> = [
    {
      id: "student",
      header: "Student",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.studentName}</p>
          <p className="text-xs text-muted-foreground">
            {row.admissionNumber}
            {row.className ? ` · ${row.className}` : ""}
            {row.sectionName ? ` · Section ${row.sectionName}` : ""}
          </p>
        </div>
      ),
      sortValue: (row) => row.studentName,
    },
    {
      id: "fee",
      header: "Fee",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.categoryName}</p>
          <p className="text-xs text-muted-foreground">
            {row.structureName} · {row.academicSessionName}
          </p>
          {row.invoiceNumber ? (
            <p className="font-mono text-[11px] text-muted-foreground">
              {row.invoiceNumber}
            </p>
          ) : null}
        </div>
      ),
      sortValue: (row) => `${row.categoryName} ${row.structureName}`,
    },
    {
      id: "dueDate",
      header: "Due date",
      cell: (row) => formatFeeDueDate(row.dueDate),
      sortValue: (row) => row.dueDate ?? "",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "netDue",
      header: "Net due",
      align: "right",
      cell: (row) => (
        <div>
          <span className="tabular-nums">
            {formatFeeAmount(row.netDue)}
          </span>
          {row.discount > 0 ? (
            <p className="text-xs text-muted-foreground">
              List {formatFeeAmount(row.amountDue)} · Discount{" "}
              {formatFeeAmount(row.discount)}
            </p>
          ) : null}
        </div>
      ),
      sortValue: (row) => row.netDue,
    },
    {
      id: "paid",
      header: "Paid",
      align: "right",
      cell: (row) => (
        <span className="tabular-nums">{formatFeeAmount(row.paidAmount)}</span>
      ),
      sortValue: (row) => row.paidAmount,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "balance",
      header: "Balance",
      align: "right",
      cell: (row) => (
        <span className="tabular-nums">{formatFeeAmount(row.balance)}</span>
      ),
      sortValue: (row) => row.balance,
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getFeeStatusBadgeVariant(row.status)}>
          {formatFeeStatus(row.status)}
        </Badge>
      ),
      sortValue: (row) => row.status,
    },
  ];

  if (canManage) {
    columns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => {
        const locked = row.paidAmount > 0;

        return (
          <div className="flex items-center justify-end gap-1.5">
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit fee for ${row.studentName}`}
                  disabled={locked}
                  title={
                    locked
                      ? "Fees with recorded payments cannot be edited"
                      : undefined
                  }
                >
                  <SquarePen aria-hidden="true" />
                </Button>
              }
              title="Edit student fee"
              description="Update the discount, due date, or waiver status for this student fee."
              submitLabel="Save changes"
              action={updateStudentFeeAction}
            >
              {(state, pending) => (
                <EditStudentFeeFields
                  state={state}
                  pending={pending}
                  fee={row}
                />
              )}
            </AcademicFormDialog>

            <ConfirmDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-destructive hover:text-destructive"
                  aria-label={`Delete fee for ${row.studentName}`}
                  disabled={locked}
                  title={
                    locked
                      ? "Fees with recorded payments cannot be deleted"
                      : undefined
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              }
              title={`Delete fee for ${row.studentName}?`}
              description="This removes the due and its invoice record. Student fees with recorded payments cannot be deleted."
              confirmLabel="Delete student fee"
              onConfirm={() => handleDelete(row.id)}
            />
          </div>
        );
      },
    });
  }

  const filters: Array<DataTableFilter<StudentFeeRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Pending", value: "pending" },
        { label: "Partial", value: "partial" },
        { label: "Paid", value: "paid" },
        { label: "Overdue", value: "overdue" },
        { label: "Waived", value: "waived" },
      ],
      getValue: (row) => row.status,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Fee assignments</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {fees.length}
            </CardTitle>
            <Wallet
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Student dues assigned in this school
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Net dues</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(totalNetDue)}
            </CardTitle>
            <CircleDollarSign
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Total after discounts
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Collected</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(totalPaid)}
            </CardTitle>
            <CircleDollarSign
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Recorded payments applied
            </p>
          </CardContent>
        </Card>

        <Card className="bg-white" size="sm">
          <CardHeader>
            <CardDescription>Outstanding balance</CardDescription>
            <CardTitle className="text-xl tabular-nums">
              {formatFeeAmount(totalOutstanding)}
            </CardTitle>
            <Wallet
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              Remaining dues across students
            </p>
          </CardContent>
        </Card>
      </div>

      <DataTable
        caption="School student fee dues"
        columns={columns}
        data={fees}
        filters={filters}
        getRowId={(row) => row.id}
        getSearchValue={(row) =>
          [
            row.studentName,
            row.admissionNumber,
            row.className ?? "",
            row.sectionName ?? "",
            row.categoryName,
            row.structureName,
            row.academicSessionName,
            row.invoiceNumber ?? "",
            formatFeeStatus(row.status),
          ].join(" ")
        }
        searchLabel="Search student fees"
        searchPlaceholder="Search students, fees, or invoices..."
        toolbarActions={
          canManage ? (
            <>
              <AcademicFormDialog
                trigger={
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!canAssignFees}
                    title={
                      canAssignFees
                        ? undefined
                        : "Create an active fee structure and active students first"
                    }
                  >
                    <Plus aria-hidden="true" />
                    Assign fee
                  </Button>
                }
                title="Assign fee to students"
                description="Assign one active fee structure to one or more active students in this school."
                submitLabel="Assign fee"
                action={assignStudentFeesAction}
              >
                {(state, pending) => (
                  <AssignFeesFields
                    state={state}
                    pending={pending}
                    structures={structures}
                    students={students}
                  />
                )}
              </AcademicFormDialog>

              <AcademicFormDialog
                trigger={
                  <Button
                    type="button"
                    size="sm"
                    disabled={!canGenerateFees}
                    title={
                      canGenerateFees
                        ? undefined
                        : "Create an academic session first"
                    }
                  >
                    <CalendarPlus aria-hidden="true" />
                    Generate dues
                  </Button>
                }
                title="Generate student dues"
                description="Create missing dues for active students from active fee structures in the selected academic session and optional class."
                submitLabel="Generate dues"
                action={generateStudentFeesAction}
              >
                {(state, pending) => (
                  <GenerateFeesFields
                    state={state}
                    pending={pending}
                    sessions={sessions}
                    classes={classes}
                  />
                )}
              </AcademicFormDialog>
            </>
          ) : null
        }
        emptyState={
          <EmptyState
            icon={<Wallet aria-hidden="true" />}
            title="No student fee dues yet"
            description="Assign a fee structure to students or generate dues for a class to start tracking student fees."
          />
        }
      />
    </div>
  );
}
