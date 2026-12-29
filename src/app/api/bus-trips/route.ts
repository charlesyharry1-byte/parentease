import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import {
  getBusTripForRoute,
  startBusTrip,
  stopBusTrip,
  updateBusTripLocation,
} from "@/lib/server-db";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const route = new URL(request.url).searchParams.get("route");
    const trip = await getBusTripForRoute(session, route);
    return NextResponse.json({ trip });
  } catch (error) {
    return jsonError(error, "Could not load the bus trip.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession(["driver", "admin"]);
    const body = (await request.json()) as {
      action?: "start" | "stop" | "location";
      route_name?: string;
      driver_name?: string;
      latitude?: number;
      longitude?: number;
      speed_kmh?: number;
    };
    const routeName = String(body.route_name ?? "").trim();
    if (!routeName) {
      return NextResponse.json({ error: "A bus route is required." }, { status: 400 });
    }
    if (body.action === "stop") {
      await stopBusTrip(session, routeName);
      return NextResponse.json({ ok: true });
    }
    if (body.action === "location") {
      await updateBusTripLocation(session, {
        route_name: routeName,
        driver_name: String(body.driver_name ?? session.fullName ?? "School Bus Driver"),
        latitude: Number(body.latitude),
        longitude: Number(body.longitude),
        speed_kmh: Number(body.speed_kmh ?? 0),
      });
      return NextResponse.json({ ok: true });
    }
    const trip = await startBusTrip(session, {
      route_name: routeName,
      driver_name: String(body.driver_name ?? session.fullName ?? "School Bus Driver"),
    });
    return NextResponse.json({ trip });
  } catch (error) {
    return jsonError(error, "Could not update the bus trip.");
  }
}
