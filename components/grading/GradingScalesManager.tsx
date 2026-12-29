"use client";

import { Plus, Power, SquarePen, Trash2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { DirectActionButton } from "@/components/academic/RowActionButton";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  activateGradingScaleAction,
  createGradeBandAction,
  createGradingScaleAction,
  deleteGradeBandAction,
  deleteGradingScaleAction,
  updateGradeBandAction,
  updateGradingScaleAction,
} from "@/lib/grading/actions";
import {
  formatGradePoint,
  formatPercentageRange,
} from "@/lib/grading/display";
import type {
  GradeBandRow,
  GradingScaleOption,
  GradingScaleRow,
} from "@/lib/grading/types";

function GradingScaleFields({
  state,
  pending,
  scale,
}: {
  state: AcademicFormState;
  pending: boolean;
  scale?: GradingScaleRow;
}) {
  const prefix = scale ? `grading-scale-edit-${scale.id}` : "grading-scale-create";

  return (
    <>
      {scale ? <input type="hidden" name="id" value={scale.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-name`}>Grading scale name</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          defaultValue={scale?.name ?? ""}
          placeholder="Percentage Grading Scale"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={scale?.isActive ?? true}
          disabled={pending}
          className="size-4 rounded border-slate-300 accent-primary"
        />
        Active grading scale
      </label>
      <p className="text-xs text-muted-foreground">
        Activating a grading scale makes it the active scale for the school and
        deactivates any other active scale.
      </p>
    </>
  );
}

function GradeBandFields({
  state,
  pending,
  scales,
  band,
}: {
  state: AcademicFormState;
  pending: boolean;
  scales: GradingScaleOption[];
  band?: GradeBandRow;
}) {
  const prefix = band ? `grade-band-edit-${band.id}` : "grade-band-create";
  const defaultScaleId =
    band?.gradingScaleId ??
    scales.find((scale) => scale.isActive)?.id ??
    scales[0]?.id ??
    "";

  return (
    <>
      {band ? <input type="hidden" name="id" value={band.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-scale`}>Grading scale</Label>
        <select
          id={`${prefix}-scale`}
          name="gradingScaleId"
          defaultValue={defaultScaleId}
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.gradingScaleId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          {scales.length === 0 ? (
            <option value="">No grading scales available</option>
          ) : null}
          {scales.map((scale) => (
            <option key={scale.id} value={scale.id}>
              {scale.name}
              {scale.isActive ? " (active)" : ""}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.gradingScaleId} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-grade`}>Grade label</Label>
          <Input
            id={`${prefix}-grade`}
            name="grade"
            defaultValue={band?.grade ?? ""}
            placeholder="A+"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.grade ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.grade} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-grade-point`}>Grade point (optional)</Label>
          <Input
            id={`${prefix}-grade-point`}
            name="gradePoint"
            type="number"
            min={0}
            max={100}
            step="0.01"
            defaultValue={band?.gradePoint ?? ""}
            placeholder="4.0"
            disabled={pending}
            aria-invalid={state.fieldErrors?.gradePoint ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.gradePoint} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-min`}>Minimum percentage</Label>
          <Input
            id={`${prefix}-min`}
            name="minPercentage"
            type="number"
            min={0}
            max={100}
            step="0.01"
            defaultValue={band?.minPercentage ?? ""}
            placeholder="80"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.minPercentage ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.minPercentage} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-max`}>Maximum percentage</Label>
          <Input
            id={`${prefix}-max`}
            name="maxPercentage"
            type="number"
            min={0}
            max={100}
            step="0.01"
            defaultValue={band?.maxPercentage ?? ""}
            placeholder="100"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.maxPercentage ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.maxPercentage} />
        </div>
      </div>
    </>
  );
}

function uniqueOptions<T extends { value: string; label: string }>(
  options: T[],
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const option of options) {
    if (seen.has(option.value)) {
      continue;
    }

    seen.add(option.value);
    result.push(option);
  }

  return result;
}

export function GradingScalesManager({
  scales,
  bands,
  canManage,
}: {
  scales: GradingScaleRow[];
  bands: GradeBandRow[];
  canManage: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeView, setActiveView] = useState<"scales" | "bands">("scales");
  const scaleOptions: GradingScaleOption[] = scales.map((scale) => ({
    id: scale.id,
    name: scale.name,
    isActive: scale.isActive,
  }));
  const canAddBand = scaleOptions.length > 0;

  function handleViewChange(view: "scales" | "bands") {
    if (view === activeView) {
      return;
    }

    setActiveView(view);
    router.replace(pathname, { scroll: false });
  }

  async function handleDeleteScale(id: string) {
    const result = await deleteGradingScaleAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  async function handleDeleteBand(id: string) {
    const result = await deleteGradeBandAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const scaleColumns: Array<DataTableColumn<GradingScaleRow>> = [
    {
      id: "name",
      header: "Grading scale",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "default" : "secondary"}>
          {row.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      sortValue: (row) => (row.isActive ? 1 : 0),
    },
    {
      id: "bands",
      header: "Grade bands",
      cell: (row) => row.bandCount,
      sortValue: (row) => row.bandCount,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
  ];

  if (canManage) {
    scaleColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {row.isActive ? null : (
            <DirectActionButton
              action={() => activateGradingScaleAction(row.id)}
              variant="ghost"
              size="sm"
              pendingLabel="Activating..."
            >
              <Power aria-hidden="true" />
              Activate
            </DirectActionButton>
          )}

          <AcademicFormDialog
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${row.name}`}
              >
                <SquarePen aria-hidden="true" />
              </Button>
            }
            title="Edit grading scale"
            description="Update the grading scale name or active status."
            submitLabel="Save changes"
            action={updateGradingScaleAction}
          >
            {(state, pending) => (
              <GradingScaleFields
                state={state}
                pending={pending}
                scale={row}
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
                aria-label={`Delete ${row.name}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title={`Delete ${row.name}?`}
            description="Deleting a grading scale also removes all of its grade bands. This action cannot be undone."
            confirmLabel="Delete grading scale"
            onConfirm={() => handleDeleteScale(row.id)}
          />
        </div>
      ),
    });
  }

  const scaleFilters: Array<DataTableFilter<GradingScaleRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getValue: (row) => (row.isActive ? "active" : "inactive"),
    },
  ];

  const bandColumns: Array<DataTableColumn<GradeBandRow>> = [
    {
      id: "grade",
      header: "Grade",
      cell: (row) => <span className="font-medium">{row.grade}</span>,
      sortValue: (row) => row.grade,
    },
    {
      id: "scale",
      header: "Grading scale",
      cell: (row) => row.gradingScaleName,
      sortValue: (row) => row.gradingScaleName,
    },
    {
      id: "range",
      header: "Percentage range",
      cell: (row) =>
        formatPercentageRange(row.minPercentage, row.maxPercentage),
      sortValue: (row) => row.minPercentage,
    },
    {
      id: "gradePoint",
      header: "Grade point",
      cell: (row) => formatGradePoint(row.gradePoint),
      sortValue: (row) => row.gradePoint ?? -1,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
  ];

  if (canManage) {
    bandColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <AcademicFormDialog
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Edit ${row.grade} band`}
              >
                <SquarePen aria-hidden="true" />
              </Button>
            }
            title="Edit grade band"
            description="Update the grade label, percentage range, or grade point."
            submitLabel="Save changes"
            action={updateGradeBandAction}
          >
            {(state, pending) => (
              <GradeBandFields
                state={state}
                pending={pending}
                scales={scaleOptions}
                band={row}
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
                aria-label={`Delete ${row.grade} band`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title={`Delete grade band ${row.grade}?`}
            description="This removes the grade band from its grading scale. This action cannot be undone."
            confirmLabel="Delete grade band"
            onConfirm={() => handleDeleteBand(row.id)}
          />
        </div>
      ),
    });
  }

  const bandScaleOptions = uniqueOptions(
    scales.map((scale) => ({
      label: scale.name,
      value: scale.id,
    })),
  );
  const bandFilters: Array<DataTableFilter<GradeBandRow>> = [
    {
      key: "scale",
      label: "Grading scale",
      allLabel: "All grading scales",
      options: bandScaleOptions,
      getValue: (row) => row.gradingScaleId,
    },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Grading configuration views"
        className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "scales"}
          variant={activeView === "scales" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("scales")}
        >
          Grading scales ({scales.length})
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "bands"}
          variant={activeView === "bands" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("bands")}
        >
          Grade bands ({bands.length})
        </Button>
      </div>

      {activeView === "scales" ? (
        <section
          role="tabpanel"
          aria-label="Grading scales"
          className="space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold">Grading scales</h2>
            <p className="text-sm text-muted-foreground">
              Configure the grading scales used by the active school and choose
              which scale is active.
            </p>
          </div>

          <DataTable
            caption="School grading scales"
            columns={scaleColumns}
            data={scales}
            filters={scaleFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [row.name, row.isActive ? "active" : "inactive"].join(" ")
            }
            searchLabel="Search grading scales"
            searchPlaceholder="Search grading scales..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button type="button" size="sm">
                      <Plus aria-hidden="true" />
                      Add grading scale
                    </Button>
                  }
                  title="Add grading scale"
                  description="Create a grading scale for the active school."
                  submitLabel="Create grading scale"
                  action={createGradingScaleAction}
                >
                  {(state, pending) => (
                    <GradingScaleFields state={state} pending={pending} />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                title="No grading scales yet"
                description="Create a grading scale, then add grade bands with percentage ranges and optional grade points."
              />
            }
          />
        </section>
      ) : (
        <section
          role="tabpanel"
          aria-label="Grade bands"
          className="space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold">Grade bands</h2>
            <p className="text-sm text-muted-foreground">
              Define grade labels, non-overlapping percentage ranges, and
              optional grade points for each grading scale.
            </p>
          </div>

          <DataTable
            caption="Grade bands"
            columns={bandColumns}
            data={bands}
            filters={bandFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [
                row.grade,
                row.gradingScaleName,
                formatPercentageRange(row.minPercentage, row.maxPercentage),
                formatGradePoint(row.gradePoint),
              ].join(" ")
            }
            searchLabel="Search grade bands"
            searchPlaceholder="Search grades or grading scales..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button type="button" size="sm" disabled={!canAddBand}>
                      <Plus aria-hidden="true" />
                      Add grade band
                    </Button>
                  }
                  title="Add grade band"
                  description="Create a grade band inside a grading scale with a non-overlapping percentage range."
                  submitLabel="Create grade band"
                  action={createGradeBandAction}
                >
                  {(state, pending) => (
                    <GradeBandFields
                      state={state}
                      pending={pending}
                      scales={scaleOptions}
                    />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                title="No grade bands yet"
                description="Create a grading scale first, then add grade bands with non-overlapping percentage ranges."
              />
            }
          />
        </section>
      )}
    </div>
  );
}
