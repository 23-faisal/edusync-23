import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { isUserRole } from "@/lib/auth/roles";

const PUBLIC_PATHS = new Set(["/sign-in"]);

export default auth((request) => {
  const { nextUrl } = request;
  const pathname = nextUrl.pathname;
  const isPublicPath = PUBLIC_PATHS.has(pathname);
  const isAuthenticated = Boolean(request.auth?.user?.id);

  if (isPublicPath) {
    if (isAuthenticated) {
      const role = request.auth?.user?.role;
      const destination = isUserRole(role)
        ? getDashboardPathForRole(role)
        : "/";
      return NextResponse.redirect(new URL(destination, nextUrl));
    }

    return NextResponse.next();
  }

  if (!isAuthenticated) {
    const signInUrl = new URL("/sign-in", nextUrl);
    signInUrl.searchParams.set("callbackUrl", `${pathname}${nextUrl.search}`);
    return NextResponse.redirect(signInUrl);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
