import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { loadBillingSummary } from "@/lib/billing";

export async function GET() {
  try {
    const session = await requireAdmin();
    const summary = await loadBillingSummary(session);
    return NextResponse.json({ summary });
  } catch (error) {
    return jsonError(error, "Could not load ParentEase subscription billing.");
  }
}
