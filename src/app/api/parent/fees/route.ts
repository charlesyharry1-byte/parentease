import { NextResponse } from "next/server";
import { jsonError, requireParent } from "@/lib/api-guard";

export async function POST() {
  try {
    await requireParent();
    return NextResponse.json(
      {
        error:
          "ParentEase does not collect school fees. The school admin settles the ParentEase subscription.",
      },
      { status: 410 },
    );
  } catch (error) {
    return jsonError(error, "School fee collection is no longer available.");
  }
}
