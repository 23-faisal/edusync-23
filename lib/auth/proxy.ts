import { getDashboardPathForRole } from "./redirect";
import { isUserRole } from "./roles";

export const PUBLIC_PATHS = new Set(["/sign-in"]);

type ProxyRedirectInput = {
  pathname: string;
  search: string;
  isAuthenticated: boolean;
  role?: unknown;
  isGuest?: boolean;
};

export function getProxyRedirect({
  pathname,
  search,
  isAuthenticated,
  role,
  isGuest = false,
}: ProxyRedirectInput): string | null {
  if (PUBLIC_PATHS.has(pathname)) {
    if (!isAuthenticated) {
      return null;
    }

    return isUserRole(role) ? getDashboardPathForRole(role) : "/";
  }

  if (!isAuthenticated && !isGuest) {
    const params = new URLSearchParams({
      callbackUrl: `${pathname}${search}`,
    });
    return `/sign-in?${params.toString()}`;
  }

  return null;
}
