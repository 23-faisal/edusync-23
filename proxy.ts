import { NextResponse } from "next/server";

import { auth } from "@/auth";
import { getProxyRedirect } from "@/lib/auth/proxy";

export default auth((request) => {
  const { nextUrl } = request;
  const redirectPath = getProxyRedirect({
    pathname: nextUrl.pathname,
    search: nextUrl.search,
    isAuthenticated: Boolean(request.auth?.user?.id),
    role: request.auth?.user?.role,
  });

  if (redirectPath) {
    return NextResponse.redirect(new URL(redirectPath, nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
