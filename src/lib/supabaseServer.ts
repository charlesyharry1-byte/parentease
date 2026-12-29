import "server-only";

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

function jwtRole(key: string): string | null {
  const parts = key.split(".");
  if (parts.length < 2) return null;
  try {
    const payload = JSON.parse(
      Buffer.from(parts[1], "base64url").toString("utf8"),
    ) as { role?: unknown };
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

function readServiceRoleKey(): string | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

  if (!key || key.includes("YOUR_SUPABASE_SERVICE_ROLE_KEY")) {
    console.error(
      "[ParentEase] SUPABASE_SERVICE_ROLE_KEY is missing. Set the server-only service role key in the environment. Do not use NEXT_PUBLIC_SUPABASE_ANON_KEY for database writes.",
    );
    return null;
  }

  if (anon && key === anon) {
    console.error(
      "[ParentEase] SUPABASE_SERVICE_ROLE_KEY matches NEXT_PUBLIC_SUPABASE_ANON_KEY. The server must use the service role key so inserts are not blocked by table policies.",
    );
    return null;
  }

  if (key.startsWith("sb_publishable_")) {
    console.error(
      "[ParentEase] SUPABASE_SERVICE_ROLE_KEY is a publishable key. Use the secret service role key on the server.",
    );
    return null;
  }

  const role = jwtRole(key);
  if (role && role !== "service_role") {
    console.error(
      `[ParentEase] SUPABASE_SERVICE_ROLE_KEY has role "${role}". The server needs the service_role key.`,
    );
    return null;
  }

  return key;
}

export function isServerSupabaseConfigured(): boolean {
  return Boolean(normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) && readServiceRoleKey());
}

let client: SupabaseClient | null = null;
let clientKey: string | null = null;

export function getSupabaseServer(): SupabaseClient {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const serviceRoleKey = readServiceRoleKey();

  if (!url) {
    console.error(
      "[ParentEase] NEXT_PUBLIC_SUPABASE_URL is missing. Add the Supabase project URL to the server environment.",
    );
  }

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to the server environment.",
    );
  }

  if (!client || clientKey !== serviceRoleKey) {
    client = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    clientKey = serviceRoleKey;
  }
  return client;
}
