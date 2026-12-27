import { z } from "zod";

import { normalizeSchoolId, normalizeUsername } from "@/lib/auth/school-id";

export const schoolCodeSchema = z
  .string()
  .trim()
  .min(2, "School ID must be at least 2 characters.")
  .max(32, "School ID must be at most 32 characters.")
  .transform(normalizeSchoolId)
  .refine(
    (value) => /^[A-Z0-9][A-Z0-9_-]{1,31}$/.test(value),
    "Use uppercase letters, numbers, hyphens, or underscores, starting with a letter or number.",
  );

const schoolNameSchema = z
  .string()
  .trim()
  .min(2, "School name must be at least 2 characters.")
  .max(120, "School name must be at most 120 characters.");

const optionalContactEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid contact email."))
  .nullable();

const optionalContactPhoneSchema = z
  .string()
  .trim()
  .max(30, "Phone number must be at most 30 characters.")
  .nullable();

const optionalAddressSchema = z
  .string()
  .trim()
  .max(300, "Address must be at most 300 characters.")
  .nullable();

const optionalWebsiteSchema = z
  .string()
  .trim()
  .max(300, "Website must be at most 300 characters.")
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter a valid website URL starting with http:// or https://.")
  .nullable();

export const schoolDetailsSchema = z.object({
  code: schoolCodeSchema,
  name: schoolNameSchema,
  contactEmail: optionalContactEmailSchema,
  contactPhone: optionalContactPhoneSchema,
  address: optionalAddressSchema,
  website: optionalWebsiteSchema,
});

export const createSchoolSchema = schoolDetailsSchema;

export const updateSchoolSchema = schoolDetailsSchema.extend({
  id: z.uuid("The selected school is invalid."),
});

export const schoolStatusActionSchema = z.object({
  schoolId: z.uuid("The selected school is invalid."),
  status: z.enum(["active", "suspended"], {
    error: "Select a valid school status.",
  }),
});

const schoolUserPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be at most 72 characters.")
  .regex(/[a-zA-Z]/, "Password must contain at least one letter.")
  .regex(/[0-9]/, "Password must contain at least one number.");

const schoolUsernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(64, "Username must be at most 64 characters.")
  .transform(normalizeUsername)
  .refine(
    (value) => /^[a-z0-9][a-z0-9._@-]{2,63}$/.test(value),
    "Use lowercase letters, numbers, dots, underscores, hyphens, or @.",
  );

const schoolUserEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

const schoolUserCredentialsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name must be at most 120 characters."),
  username: schoolUsernameSchema,
  email: schoolUserEmailSchema,
  password: schoolUserPasswordSchema,
  confirmPassword: z.string().min(1, "Confirm the password."),
});

function validatePasswordConfirmation(
  data: { password: string; confirmPassword: string },
  ctx: z.RefinementCtx,
) {
  if (data.password !== data.confirmPassword) {
    ctx.addIssue({
      code: "custom",
      path: ["confirmPassword"],
      message: "Passwords do not match.",
    });
  }
}

export const createSchoolUserSchema = schoolUserCredentialsSchema
  .extend({
    schoolId: z.uuid("Select a valid school."),
  })
  .superRefine(validatePasswordConfirmation);

export const createSchoolAdminSchema = createSchoolUserSchema;
export const createSchoolAccountsUserSchema = createSchoolUserSchema;

export const createAccountsUserSchema =
  schoolUserCredentialsSchema.superRefine(validatePasswordConfirmation);

export const changeAdminPasswordSchema = z
  .object({
    userId: z.uuid("The selected administrator is invalid."),
    password: schoolUserPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm the password."),
  })
  .superRefine(validatePasswordConfirmation);

export const changeSchoolUserPasswordSchema = z
  .object({
    userId: z.uuid("The selected account is invalid."),
    password: schoolUserPasswordSchema,
    confirmPassword: z.string().min(1, "Confirm the password."),
  })
  .superRefine(validatePasswordConfirmation);

export const removeAccountsUserSchema = z.object({
  userId: z.uuid("The selected accounts user is invalid."),
});

export type SchoolDetailsInput = z.infer<typeof schoolDetailsSchema>;
export type CreateSchoolInput = z.infer<typeof createSchoolSchema>;
export type UpdateSchoolInput = z.infer<typeof updateSchoolSchema>;
export type SchoolStatusActionInput = z.infer<
  typeof schoolStatusActionSchema
>;
export type CreateSchoolUserInput = z.infer<typeof createSchoolUserSchema>;
export type CreateAccountsUserInput = z.infer<
  typeof createAccountsUserSchema
>;
export type ChangeAdminPasswordInput = z.infer<
  typeof changeAdminPasswordSchema
>;
export type ChangeSchoolUserPasswordInput = z.infer<
  typeof changeSchoolUserPasswordSchema
>;
export type RemoveAccountsUserInput = z.infer<
  typeof removeAccountsUserSchema
>;
