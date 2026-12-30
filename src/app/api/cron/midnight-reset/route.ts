import { handleCronGet } from "@/lib/cron-route";

export async function GET(request: Request) {
  return handleCronGet(request, "midnight-reset");
}
