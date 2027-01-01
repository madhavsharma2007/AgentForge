import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ConfigError } from "./config";

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = "";

function normalizeEnvValue(raw: string | undefined): string {
  const trimmed = (raw || "").trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function normalizeSupabaseUrl(raw: string): string {
  return raw.replace(/\/+$/, "").replace(/\/rest\/v1$/i, "");
}

export function isFetchNetworkError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("fetch failed") ||
    lower.includes("enotfound") ||
    lower.includes("econnrefused") ||
    lower.includes("etimedout") ||
    lower.includes("econnreset") ||
    lower.includes("networkerror") ||
    lower.includes("getaddrinfo")
  );
}

export function formatSupabaseError(
  err: { message?: string; details?: string; code?: string } | null | undefined,
  fallback: string
): string {
  const rawMessage = err?.message?.trim() || "";
  const rawDetails = err?.details?.trim() || "";
  const combined = [rawMessage, rawDetails].filter(Boolean).join(" — ");

  if (!combined) return fallback;

  if (isFetchNetworkError(combined)) {
    return (
      "Cannot reach Supabase database (network/DNS fetch failed). " +
      "Check that your Supabase project is not paused in the Supabase Dashboard " +
      "(free projects auto-pause after inactivity) and that SUPABASE_URL in Vercel " +
      "matches https://<project-ref>.supabase.co."
    );
  }

  if (
    err?.code === "PGRST205" ||
    rawMessage.toLowerCase().includes("schema cache")
  ) {
    return (
      `${rawMessage}. Run supabase/migrations/0001_init.sql and ` +
      `0002_rpc_and_storage.sql in Supabase SQL Editor, then run ` +
      `"notify pgrst, 'reload schema';".`
    );
  }

  return rawMessage || fallback;
}

export function getSupabaseAdmin(): SupabaseClient {
  const rawUrl = normalizeEnvValue(process.env.SUPABASE_URL);
  const key = normalizeEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);

  const missing: string[] = [];
  if (!rawUrl) missing.push("SUPABASE_URL");
  if (!key) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missing.length > 0) {
    throw new ConfigError("Supabase", missing);
  }

  const url = normalizeSupabaseUrl(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new ConfigError("Supabase", [
      "valid SUPABASE_URL (https://<project-ref>.supabase.co)",
    ]);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new ConfigError("Supabase", [
      "SUPABASE_URL must start with https:// (use Project URL, not postgres:// connection string)",
    ]);
  }

  const configKey = `${url}|${key}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

export async function checkSupabaseHealth(): Promise<{
  reachable: boolean;
  schemaReady: boolean;
  errorCode?: string;
  hint?: string;
}> {
  try {
    const db = getSupabaseAdmin();
    const { error } = await db
      .from("workspaces")
      .select("id", { count: "exact", head: true })
      .limit(1);

    if (!error) {
      return { reachable: true, schemaReady: true };
    }

    const combined = [error.message, error.details].filter(Boolean).join(" — ");
    if (isFetchNetworkError(combined)) {
      return {
        reachable: false,
        schemaReady: false,
        errorCode: "NETWORK_FETCH_FAILED",
        hint: "Supabase host could not be reached. Resume the project if paused in Supabase Dashboard, or verify SUPABASE_URL in Vercel.",
      };
    }

    if (
      error.code === "PGRST205" ||
      (error.message || "").toLowerCase().includes("schema cache")
    ) {
      return {
        reachable: true,
        schemaReady: false,
        errorCode: error.code || "MISSING_TABLES",
        hint: "Supabase is reachable, but public.workspaces is missing. Run 0001_init.sql and 0002_rpc_and_storage.sql in Supabase SQL Editor, then notify pgrst, 'reload schema'.",
      };
    }

    return {
      reachable: true,
      schemaReady: false,
      errorCode: error.code || "SUPABASE_ERROR",
      hint: error.message,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      reachable: false,
      schemaReady: false,
      errorCode: (err as { name?: string })?.name === "ConfigError" ? "INVALID_CONFIG" : "FETCH_FAILED",
      hint: isFetchNetworkError(msg)
        ? "Supabase host could not be reached. Resume the project if paused in Supabase Dashboard, or verify SUPABASE_URL in Vercel."
        : msg,
    };
  }
}
