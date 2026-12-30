import { NextResponse } from "next/server";
import { ApiError, jsonError, requireParent } from "@/lib/api-guard";
import {
  ALERT_CHANNEL_PREFERENCES,
  normalizeAlertChannelPreference,
} from "@/lib/parent-notifications";
import {
  listParentNotifications,
  setParentAlertChannelPreference,
} from "@/lib/server-db";

export async function GET() {
  try {
    const session = await requireParent();
    const payload = await listParentNotifications(session);
    return NextResponse.json({
      alert_channel_preference: payload.alert_channel_preference,
      children: payload.children,
    });
  } catch (error) {
    return jsonError(error, "Could not load alert preferences.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireParent();
    const body = (await request.json()) as {
      alert_channel_preference?: string;
      student_id?: string;
    };
    const preference = String(body.alert_channel_preference ?? "").trim();
    if (!ALERT_CHANNEL_PREFERENCES.includes(preference as (typeof ALERT_CHANNEL_PREFERENCES)[number])) {
      throw new ApiError("Choose In-App & Push Only or SMS backup.");
    }
    const students = await setParentAlertChannelPreference(
      session,
      normalizeAlertChannelPreference(preference),
      body.student_id?.trim() || undefined,
    );
    return NextResponse.json({
      students,
      alert_channel_preference: normalizeAlertChannelPreference(preference),
    });
  } catch (error) {
    return jsonError(error, "Could not save alert preferences.");
  }
}
