import { NextResponse } from "next/server";
import { jsonError } from "@/lib/api-guard";
import { readSessionFromCookies, toSessionUser } from "@/lib/auth";

const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export async function GET() {
  try {
    const session = await readSessionFromCookies();
    if (!session) {
      return NextResponse.json(
        { session: null },
        { status: 401, headers: NO_STORE },
      );
    }
    return NextResponse.json(
      { session: toSessionUser(session) },
      { headers: NO_STORE },
    );
  } catch (error) {
    const response = jsonError(error, "Could not read the current session.");
    response.headers.set("Cache-Control", NO_STORE["Cache-Control"]);
    response.headers.set("Pragma", "no-cache");
    return response;
  }
}
