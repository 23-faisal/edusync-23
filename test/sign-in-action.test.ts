import { beforeEach, describe, expect, it, vi } from "vitest";

import { signInAction } from "@/app/sign-in/actions";
import { signIn } from "@/auth";
import type { SignInActionState } from "@/lib/auth/action-state";

vi.mock("@/auth", () => ({
  signIn: vi.fn(),
}));

vi.mock("next-auth", () => ({
  AuthError: class AuthError extends Error {},
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

const mockedSignIn = vi.mocked(signIn);
const initialState: SignInActionState = { status: "idle" };

function formData(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

describe("signInAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns field errors for invalid credentials input", async () => {
    const result = await signInAction(
      initialState,
      formData({ schoolId: "", username: "", password: "" }),
    );

    expect(result.status).toBe("error");
    expect(result.fieldErrors?.schoolId).toBeTruthy();
    expect(result.fieldErrors?.username).toBeTruthy();
    expect(result.fieldErrors?.password).toBeTruthy();
    expect(mockedSignIn).not.toHaveBeenCalled();
  });

  it("redirects to the role dashboard router by default", async () => {
    mockedSignIn.mockResolvedValueOnce("/dashboard");

    await expect(
      signInAction(
        initialState,
        formData({
          schoolId: " edusync23 ",
          username: " Admin@Example.com ",
          password: "Secret123!",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");

    expect(mockedSignIn).toHaveBeenCalledWith(
      "credentials",
      expect.objectContaining({
        schoolId: "EDUSYNC23",
        username: "admin@example.com",
        password: "Secret123!",
        redirect: false,
        redirectTo: "/dashboard",
      }),
    );
  });

  it("preserves safe callback paths", async () => {
    mockedSignIn.mockResolvedValueOnce("/lists/students?page=2");

    await expect(
      signInAction(
        initialState,
        formData({
          schoolId: "EDUSYNC23",
          username: "teacher@example.com",
          password: "Secret123!",
          callbackUrl: "/lists/students?page=2",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/lists/students?page=2");
  });

  it("rejects external callback paths", async () => {
    mockedSignIn.mockResolvedValueOnce("/dashboard");

    await expect(
      signInAction(
        initialState,
        formData({
          schoolId: "EDUSYNC23",
          username: "teacher@example.com",
          password: "Secret123!",
          callbackUrl: "https://evil.example/steal",
        }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("returns a generic error when Auth.js reports a credentials error", async () => {
    mockedSignIn.mockResolvedValueOnce(
      "http://localhost:3000/sign-in?error=CredentialsSignin&code=credentials",
    );

    const result = await signInAction(
      initialState,
      formData({
        schoolId: "EDUSYNC23",
        username: "teacher@example.com",
        password: "wrong-password",
      }),
    );

    expect(result).toEqual({
      status: "error",
      message: "Invalid school ID, username, or password. Please try again.",
    });
  });
});
