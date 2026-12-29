export function friendlyError(err: unknown): string {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : "Something went wrong while talking to the school database.";

  if (/failed to fetch|network|fetch/i.test(message)) {
    return "Could not reach the school server. Check your internet connection and try again.";
  }
  if (/invalid api key|jwt|not configured|service role/i.test(message)) {
    return "The school server is missing database keys. Check the Vercel environment variables.";
  }
  if (/row-level security|permission denied|42501/i.test(message)) {
    return "The school database blocked this request. Check the table policies in Supabase.";
  }
  if (/unauthenticated|sign in/i.test(message)) {
    return "Please sign in again to continue.";
  }
  return message;
}
