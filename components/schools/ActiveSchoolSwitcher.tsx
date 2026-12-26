"use client";

import { School as SchoolIcon } from "lucide-react";
import { usePathname } from "next/navigation";

import {
  clearActiveSchoolAction,
  setActiveSchoolAction,
} from "@/lib/schools/actions";
import type { SchoolSwitcherData } from "@/lib/schools/types";

export function ActiveSchoolSwitcher({
  schools,
  activeSchoolId,
}: SchoolSwitcherData) {
  const pathname = usePathname();

  if (schools.length === 0) {
    return null;
  }

  return (
    <form action={setActiveSchoolAction} className="flex items-center gap-2">
      <input type="hidden" name="returnTo" value={pathname} />
      <SchoolIcon className="size-4 text-slate-500" aria-hidden="true" />
      <label htmlFor="active-school-switcher" className="sr-only">
        Active school
      </label>
      <select
        key={activeSchoolId ?? "none"}
        id="active-school-switcher"
        name="schoolId"
        defaultValue={activeSchoolId ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="max-w-36 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 sm:max-w-56"
      >
        <option value="" disabled>
          Select school
        </option>
        {schools.map((school) => (
          <option key={school.id} value={school.id}>
            {school.code} — {school.name}
          </option>
        ))}
      </select>
      {activeSchoolId ? (
        <button
          type="submit"
          formAction={clearActiveSchoolAction}
          className="rounded-md px-2 py-1 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          Clear
        </button>
      ) : null}
    </form>
  );
}
