import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-guard";
import { findDemoParentWhatsApp } from "@/lib/server-db";

export async function GET() {
  try {
    const parentWhatsapp = await findDemoParentWhatsApp();
    return NextResponse.json({ parentWhatsapp });
  } catch (error) {
    return jsonError(error, "Could not load the demo parent login.");
  }
}
