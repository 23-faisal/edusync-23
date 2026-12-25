export type AcademicTeacherOption = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  status: string;
};

export type AcademicClassOption = {
  id: string;
  name: string;
  academicSessionName: string;
};

export type AcademicSectionOption = {
  id: string;
  classId: string;
  name: string;
  className: string;
  academicSessionName: string;
};

export type AcademicSubjectOption = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
};

export const CONTROL_CLASS_NAME =
  "h-9 w-full rounded-4xl border border-input bg-white px-3 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive";
