import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import { acknowledgeParentUpdate } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireParent();
    const body = (await request.json()) as {
      source?: string;
      log_id?: string;
      notification_id?: string;
    };
    let source = String(body.source ?? "").trim();
    let logId = String(body.log_id ?? "").trim();
    const notificationId = String(body.notification_id ?? "").trim();
    if ((!source || !logId) && notificationId) {
      if (notificationId.startsWith("scan-")) {
        source = "scan";
        logId = notificationId.slice(5);
      } else if (notificationId.startsWith("care-")) {
        source = "care";
        logId = notificationId.slice(5);
      }
    }
    if (source !== "scan" && source !== "care") {
      throw new ApiError("Choose a scan or care update to acknowledge.");
    }
    if (!logId) throw new ApiError("An update is required.");
    const result = await acknowledgeParentUpdate(session, {
      source,
      logId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not acknowledge this update.");
  }
}
