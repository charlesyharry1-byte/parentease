import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function normalizeSupabaseUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^['"]|['"]$/g, "");
  if (!trimmed || trimmed.includes("YOUR_PROJECT_REF")) return null;
  try {
    const parsed = new URL(trimmed);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return trimmed.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "") || null;
  }
}

const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || null;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    url &&
      anonKey &&
      !anonKey.includes("YOUR_SUPABASE_ANON_KEY"),
  );
}

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured() || !url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.",
    );
  }
  if (!client) {
    client = createClient(url, anonKey);
  }
  return client;
}

export function friendlyError(err: unknown): string {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err && "message" in err
        ? String((err as { message: unknown }).message)
        : "Something went wrong while talking to the school database.";

  if (/failed to fetch|network|fetch/i.test(message)) {
    return "Could not reach the school database. Check your internet connection and try again.";
  }
  if (/invalid api key|jwt|not configured/i.test(message)) {
    return "Supabase rejected the app keys. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.";
  }
  if (/row-level security|permission denied|42501/i.test(message)) {
    return "The school database blocked this request. Check the table policies in Supabase.";
  }
  return message;
}
