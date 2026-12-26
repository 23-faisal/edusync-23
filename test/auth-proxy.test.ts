import { describe, expect, it } from "vitest";

import { getProxyRedirect } from "@/lib/auth/proxy";

describe("proxy redirect logic", () => {
  it("allows unauthenticated users to view the sign-in page", () => {
    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: false,
      }),
    ).toBeNull();
  });

  it("redirects authenticated users away from sign-in to their dashboard", () => {
    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: true,
        role: "teacher",
      }),
    ).toBe("/teacher");

    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: true,
        role: "super_admin",
      }),
    ).toBe("/super-admin");

    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: true,
        role: "accounts",
      }),
    ).toBe("/accounts");

    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: true,
        role: "class_teacher",
      }),
    ).toBe("/teacher");
  });

  it("redirects unauthenticated protected requests to sign-in with callback", () => {
    expect(
      getProxyRedirect({
        pathname: "/lists/students",
        search: "?page=2",
        isAuthenticated: false,
      }),
    ).toBe("/sign-in?callbackUrl=%2Flists%2Fstudents%3Fpage%3D2");
  });

  it("allows authenticated users through protected routes", () => {
    expect(
      getProxyRedirect({
        pathname: "/lists/students",
        search: "",
        isAuthenticated: true,
        role: "admin",
      }),
    ).toBeNull();
  });

  it("allows guest preview users through protected routes", () => {
    expect(
      getProxyRedirect({
        pathname: "/lists/students",
        search: "",
        isAuthenticated: false,
        isGuest: true,
      }),
    ).toBeNull();
  });

  it("allows guest preview users to open the sign-in page", () => {
    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: false,
        isGuest: true,
      }),
    ).toBeNull();
  });

  it("falls back to root when an authenticated session has an invalid role", () => {
    expect(
      getProxyRedirect({
        pathname: "/sign-in",
        search: "",
        isAuthenticated: true,
        role: "unknown",
      }),
    ).toBe("/");
  });
});
