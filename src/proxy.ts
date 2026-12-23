import { type NextRequest, NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { contentSecurityPolicy, createNonce } from "@/lib/csp";

/**
 * Passes the request on with a fresh CSP nonce. Next.js reads the policy from the request
 * and puts the nonce on its scripts. API responses are JSON and need no policy.
 */
function next(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) return NextResponse.next();
  const nonce = createNonce();
  const csp = contentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Public paths that never need auth
  const isPublicPath =
    pathname === "/" ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") || // Better Auth endpoints
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon");

  if (isPublicPath) {
    return next(request);
  }

  // Protected paths: /dashboard, /depots, /admin
  const isProtectedPath =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/depots") ||
    pathname.startsWith("/admin");

  if (isProtectedPath) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });

    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(loginUrl);
    }

    // Admin-only paths
    if (pathname.startsWith("/admin") && session.user.role !== "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  // Redirect logged-in users away from login page
  if (pathname.startsWith("/login")) {
    const session = await auth.api.getSession({
      headers: request.headers,
    });
    if (session) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return next(request);
}

export const config = {
  matcher: [
    // Match all paths except static files and Next.js internals. The upload of a backup is
    // left out because Next.js cuts bodies over 10 MB here; its route checks the session
    "/((?!api/admin/backups/upload|_next/static|_next/image|favicon.ico).*)",
  ],
};
