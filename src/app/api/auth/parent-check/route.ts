import { NextResponse } from "next/server";
import { ApiError, jsonError } from "@/lib/api-guard";
import { normalizePhone } from "@/lib/format";
import { findParentLogin } from "@/lib/server-db";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { parent_whatsapp?: string };
    const phone = normalizePhone(String(body.parent_whatsapp ?? "").trim());
    if (!phone) throw new ApiError("Enter the parent WhatsApp number.");
    const parent = await findParentLogin(phone);
    if (!parent) {
      throw new ApiError("No student is linked to that WhatsApp number.", 404);
    }
    return NextResponse.json({
      ok: true,
      parentName: parent.parentName,
      parentWhatsapp: parent.parentWhatsapp,
    });
  } catch (error) {
    return jsonError(error, "Could not check that WhatsApp number.");
  }
}
