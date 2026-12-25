import type { ZodError } from "zod";

import type {
  AcademicActionResult,
  AcademicFormState,
} from "./action-state";

export function getFormString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export function getFormBoolean(formData: FormData, key: string): boolean {
  const value = formData.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function getOptionalFormString(
  formData: FormData,
  key: string,
): string | null {
  const value = getFormString(formData, key).trim();
  return value ? value : null;
}

export function getFieldErrors(
  error: ZodError,
): Partial<Record<string, string>> {
  const fieldErrors: Partial<Record<string, string>> = {};
  const flattened = error.flatten().fieldErrors as Record<
    string,
    string[] | undefined
  >;

  for (const [key, messages] of Object.entries(flattened)) {
    if (Array.isArray(messages) && messages[0]) {
      fieldErrors[key] = messages[0];
    }
  }

  if (Object.keys(fieldErrors).length === 0) {
    fieldErrors.form = error.issues[0]?.message ?? "Invalid input.";
  }

  return fieldErrors;
}

export function validationErrorState(
  error: ZodError,
  message = "Please correct the errors below.",
): AcademicFormState {
  return {
    status: "error",
    message,
    fieldErrors: getFieldErrors(error),
  };
}

export function formErrorState(
  message: string,
  fieldErrors?: Partial<Record<string, string>>,
): AcademicFormState {
  return {
    status: "error",
    message,
    fieldErrors,
  };
}

export function formSuccessState(message: string): AcademicFormState {
  return {
    status: "success",
    message,
  };
}

export function actionSuccess(message: string): AcademicActionResult {
  return { status: "success", message };
}

export function actionError(message: string): AcademicActionResult {
  return { status: "error", message };
}

function getErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") {
    return undefined;
  }

  const record = error as { code?: unknown; cause?: unknown };

  if (typeof record.code === "string") {
    return record.code;
  }

  return getErrorCode(record.cause);
}

export function isUniqueViolation(error: unknown): boolean {
  return getErrorCode(error) === "23505";
}
