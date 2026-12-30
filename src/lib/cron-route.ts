import "server-only";

import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { jsonError } from "./api-guard";
import { runCronJob, type CronJobId } from "./cron-jobs";
import { verifyCron } from "./verifyCron";

export async function handleCronGet(request: Request, job: CronJobId) {
  try {
    const auth = await verifyCron(request);
    if (!auth.ok) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const result = await runCronJob(
      job,
      auth.source === "admin" ? { schoolId: auth.schoolId } : undefined,
    );
    return NextResponse.json(result);
  } catch (error) {
    unstable_rethrow(error);
    return jsonError(error, "Could not run the scheduled school job.");
  }
}
