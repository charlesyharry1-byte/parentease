import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { addCareLogs, type CareLogInput } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireSession(["teacher", "admin"]);
    const body = (await request.json()) as CareLogInput | { logs: CareLogInput[] };
    const inputs = "logs" in body && Array.isArray(body.logs) ? body.logs : [body as CareLogInput];
    const logs = await addCareLogs(session, inputs);
    return NextResponse.json({ logs });
  } catch (error) {
    return jsonError(error, "Could not save the care update.");
  }
}
