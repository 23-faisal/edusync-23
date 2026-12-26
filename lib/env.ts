import "server-only";
import { z } from "zod";

import { DEFAULT_PLATFORM_SCHOOL_ID } from "@/lib/auth/school-id";
import { DEFAULT_SCHOOL_CODE } from "@/lib/db/schema/schools";

const optionalString = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    DATABASE_URL: z
      .url("DATABASE_URL must be a valid URL")
      .refine(
        (value) =>
          value.startsWith("postgres://") ||
          value.startsWith("postgresql://"),
        "DATABASE_URL must use the postgres:// or postgresql:// protocol",
      ),
    AUTH_SECRET: z
      .string()
      .min(32, "AUTH_SECRET must be at least 32 characters"),
    SUPER_ADMIN_SCHOOL_ID: z.preprocess(
      optionalString,
      z
        .string()
        .trim()
        .min(1, "SUPER_ADMIN_SCHOOL_ID must not be empty")
        .max(64, "SUPER_ADMIN_SCHOOL_ID must be at most 64 characters")
        .default(DEFAULT_PLATFORM_SCHOOL_ID)
        .transform((value) => value.toUpperCase()),
    ),
    SUPER_ADMIN_EMAIL: z.preprocess(
      optionalString,
      z
        .string()
        .trim()
        .toLowerCase()
        .pipe(z.email("SUPER_ADMIN_EMAIL must be a valid email address"))
        .optional(),
    ),
    SUPER_ADMIN_PASSWORD: z.preprocess(
      optionalString,
      z
        .string()
        .min(8, "SUPER_ADMIN_PASSWORD must be at least 8 characters")
        .max(72, "SUPER_ADMIN_PASSWORD must be at most 72 characters")
        .optional(),
    ),
    GUEST_PREVIEW_SCHOOL_CODE: z.preprocess(
      optionalString,
      z
        .string()
        .trim()
        .min(1, "GUEST_PREVIEW_SCHOOL_CODE must not be empty")
        .max(64, "GUEST_PREVIEW_SCHOOL_CODE must be at most 64 characters")
        .default(DEFAULT_SCHOOL_CODE)
        .transform((value) => value.toUpperCase()),
    ),
  })
  .superRefine((data, context) => {
    if (Boolean(data.SUPER_ADMIN_EMAIL) !== Boolean(data.SUPER_ADMIN_PASSWORD)) {
      context.addIssue({
        code: "custom",
        path: ["SUPER_ADMIN_EMAIL"],
        message:
          "SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be provided together",
      });
    }

    if (data.SUPER_ADMIN_SCHOOL_ID === DEFAULT_SCHOOL_CODE) {
      context.addIssue({
        code: "custom",
        path: ["SUPER_ADMIN_SCHOOL_ID"],
        message:
          "SUPER_ADMIN_SCHOOL_ID must be reserved and cannot match a real school code",
      });
    }

    if (data.GUEST_PREVIEW_SCHOOL_CODE === data.SUPER_ADMIN_SCHOOL_ID) {
      context.addIssue({
        code: "custom",
        path: ["GUEST_PREVIEW_SCHOOL_CODE"],
        message:
          "GUEST_PREVIEW_SCHOOL_CODE must identify a real school and cannot match SUPER_ADMIN_SCHOOL_ID",
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(
  source: Record<string, string | undefined> = process.env,
): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("; ");

    throw new Error(`Invalid environment variables — ${details}`);
  }

  return result.data;
}

export const env = parseEnv(process.env);
