import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";
import { generatePickupOtp } from "@/lib/server-db";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireSession(["parent", "admin", "gate"]);
    const { id } = await context.params;
    const otp = await generatePickupOtp(session, id);
    return NextResponse.json({ otp });
  } catch (error) {
    return jsonError(error, "Could not create a pickup code.");
  }
}
