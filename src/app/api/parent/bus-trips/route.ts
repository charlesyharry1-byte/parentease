import { NextResponse } from "next/server";
import { jsonError, requireParent } from "@/lib/api-guard";
import { getBusTripForRoute, listStudentsForSession } from "@/lib/server-db";
import type { BusTrip } from "@/lib/types";

export async function GET(request: Request) {
  try {
    const session = await requireParent();
    const requested = new URL(request.url).searchParams.get("route")?.trim();
    const children = await listStudentsForSession(session);
    const allowedRoutes = Array.from(
      new Set(
        children
          .map((child) => child.bus_route?.trim())
          .filter((route): route is string => Boolean(route)),
      ),
    );

    if (requested) {
      const allowed = allowedRoutes.some(
        (route) => route.toLowerCase() === requested.toLowerCase(),
      );
      const trip = allowed ? await getBusTripForRoute(session, requested) : null;
      return NextResponse.json({ trip });
    }

    const trips: Record<string, BusTrip | null> = {};
    for (const route of allowedRoutes) {
      trips[route] = await getBusTripForRoute(session, route);
    }
    return NextResponse.json({ trips });
  } catch (error) {
    return jsonError(error, "Could not load the bus location.");
  }
}
