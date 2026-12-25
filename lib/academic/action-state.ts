export type AcademicFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<string, string>>;
};

export type AcademicActionResult = {
  status: "success" | "error";
  message: string;
};

export const INITIAL_ACADEMIC_FORM_STATE: AcademicFormState = {
  status: "idle",
};
