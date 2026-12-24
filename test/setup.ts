import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});

process.env.DATABASE_URL ??=
  "postgresql://postgres:postgres@localhost:5432/edusync23_test";
process.env.AUTH_SECRET ??= "test-secret-at-least-32-characters-long";
