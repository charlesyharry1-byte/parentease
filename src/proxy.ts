import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  homePathForRole,
  requiredRoleForPath,
  toAppRole,
  verifySessionToken,
} from "@/lib/auth-token";

const NO_STORE = "no-store, no-cache, must-revalidate, private";

function withNoStore(response: NextResponse) {
  response.headers.set("Cache-Control", NO_STORE);
  response.headers.set("Pragma", "no-cache");
  return response;
}

export async function proxy(request: NextRequest) {
  const requiredRole = requiredRoleForPath(request.nextUrl.pathname);
  if (!requiredRole) return NextResponse.next();

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );

  if (!session) {
    return withNoStore(NextResponse.redirect(new URL("/", request.url)));
  }

  if (toAppRole(session.role) !== requiredRole) {
    return withNoStore(
      NextResponse.redirect(new URL(homePathForRole(session.role), request.url)),
    );
  }

  return withNoStore(NextResponse.next());
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/driver",
    "/driver/:path*",
    "/security",
    "/security/:path*",
    "/teacher",
    "/teacher/:path*",
    "/parent",
    "/parent/:path*",
    "/scanner",
    "/scanner/:path*",
  ],
};
