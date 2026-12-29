import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  requiredRoleForPath,
  toAppRole,
  verifySessionToken,
} from "@/lib/auth-token";

export async function proxy(request: NextRequest) {
  const requiredRole = requiredRoleForPath(request.nextUrl.pathname);
  if (!requiredRole) return NextResponse.next();

  const session = await verifySessionToken(
    request.cookies.get(SESSION_COOKIE)?.value,
  );
  if (!session || toAppRole(session.role) !== requiredRole) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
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
  ],
};
