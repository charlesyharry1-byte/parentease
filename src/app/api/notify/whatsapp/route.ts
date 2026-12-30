import { NextResponse } from "next/server";
import { jsonError, requireStaff } from "@/lib/api-guard";
import { markWhatsAppSent } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const session = await requireStaff();
    const body = (await request.json()) as {
      scan_log_id?: string;
      care_log_id?: string;
      care_log_ids?: string[];
    };
    await markWhatsAppSent(session, {
      scanLogId: body.scan_log_id?.trim() || undefined,
      careLogId: body.care_log_id?.trim() || undefined,
      careLogIds: Array.isArray(body.care_log_ids)
        ? body.care_log_ids.map((id) => String(id).trim()).filter(Boolean)
        : undefined,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return jsonError(error, "Could not record the WhatsApp send.");
  }
}
