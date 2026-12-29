import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { createPickupPass } from "@/lib/server-db";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession(["parent", "admin"]);
    const { id } = await context.params;
    const input = (await request.json()) as {
      name: string;
      phone: string;
      relationship: string;
    };
    const pass = await createPickupPass(session, id, input);
    return NextResponse.json({ pass });
  } catch (error) {
    return jsonError(error, "Could not create the pickup pass.");
  }
}
