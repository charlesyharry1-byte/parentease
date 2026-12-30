import { NextResponse } from "next/server";
import { jsonError, requireSession } from "@/lib/api-guard";

export async function POST() {
  try {
    await requireSession(["admin"]);
    return NextResponse.json(
      {
        error:
          "ParentEase does not collect school fees. Use /admin/billing for the school subscription.",
      },
      { status: 410 },
    );
  } catch (error) {
    return jsonError(error, "School fee collection is no longer available.");
  }
}
