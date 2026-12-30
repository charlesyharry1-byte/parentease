import { NextResponse } from "next/server";
import { jsonError, requireAdmin } from "@/lib/api-guard";
import { CRON_JOBS, isCronJobId, runCronJob } from "@/lib/cron-jobs";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({
      jobs: CRON_JOBS,
      cronSecretConfigured: Boolean(process.env.CRON_SECRET?.trim()),
    });
  } catch (error) {
    return jsonError(error, "Could not load the cron job panel.");
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireAdmin();
    const body = (await request.json()) as { job?: string };
    const job = String(body.job ?? "").trim();
    if (!isCronJobId(job)) {
      return NextResponse.json({ error: "Choose a valid cron job to run." }, { status: 400 });
    }
    const result = await runCronJob(job, { schoolId: session.schoolId });
    return NextResponse.json(result);
  } catch (error) {
    return jsonError(error, "Could not run the selected school job.");
  }
}
