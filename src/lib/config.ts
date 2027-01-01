import { NextResponse } from "next/server";
import type { ServiceStatus } from "@/types";

export class ConfigError extends Error {
  public readonly missing: string[];
  public readonly service: string;

  constructor(service: string, missing: string[]) {
    super(
      `${service} is not configured. Add ${missing.join(", ")} in .env.local`
    );
    this.name = "ConfigError";
    this.service = service;
    this.missing = missing;
  }
}

export function getFirebaseClientStatus() {
  const keys = [
    ["NEXT_PUBLIC_FIREBASE_API_KEY", process.env.NEXT_PUBLIC_FIREBASE_API_KEY],
    ["NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN],
    ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID],
    ["NEXT_PUBLIC_FIREBASE_APP_ID", process.env.NEXT_PUBLIC_FIREBASE_APP_ID],
  ] as const;
  const missing = keys.filter(([, v]) => !v || !v.trim()).map(([k]) => k);
  return { ok: missing.length === 0, missing };
}

export function getServerServiceStatus(): ServiceStatus {
  const fc = getFirebaseClientStatus();

  const hasServiceJson = Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim());
  const firebaseAdminKeys: Array<[string, string | undefined]> = [
    ["FIREBASE_PROJECT_ID", process.env.FIREBASE_PROJECT_ID],
    ["FIREBASE_CLIENT_EMAIL", process.env.FIREBASE_CLIENT_EMAIL],
    ["FIREBASE_PRIVATE_KEY", process.env.FIREBASE_PRIVATE_KEY],
  ];
  const firebaseAdminMissing: string[] = hasServiceJson
    ? []
    : firebaseAdminKeys.filter(([, v]) => !v || !v.trim()).map(([k]) => k);

  const supabaseKeys: Array<[string, string | undefined]> = [
    ["SUPABASE_URL", process.env.SUPABASE_URL],
    ["SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY],
  ];
  const supabaseMissing: string[] = supabaseKeys
    .filter(([, v]) => !v || !v.trim())
    .map(([k]) => k);

  const geminiMissing = process.env.GEMINI_API_KEY?.trim() ? [] : ["GEMINI_API_KEY"];

  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
  const emailMissing = hasResend || hasSmtp ? [] : ["RESEND_API_KEY (or SMTP_HOST/USER/PASS)"];

  const encryptionMissing = process.env.ENCRYPTION_SECRET?.trim()
    ? []
    : ["ENCRYPTION_SECRET"];

  return {
    firebaseClient: fc.ok,
    firebaseAdmin: firebaseAdminMissing.length === 0,
    supabase: supabaseMissing.length === 0,
    gemini: geminiMissing.length === 0,
    email: emailMissing.length === 0,
    encryption: encryptionMissing.length === 0,
    missing: {
      firebaseClient: fc.missing,
      firebaseAdmin: firebaseAdminMissing,
      supabase: supabaseMissing,
      gemini: geminiMissing,
      email: emailMissing,
      encryption: encryptionMissing,
    },
  };
}

export function handleApiError(err: unknown) {
  if (err instanceof ConfigError) {
    return NextResponse.json(
      {
        error: err.message,
        code: "MISSING_CONFIG",
        service: err.service,
        missing: err.missing,
      },
      { status: 503 }
    );
  }
  const rawMessage =
    err instanceof Error ? err.message : "An unexpected server error occurred";
  const lower = rawMessage.toLowerCase();
  const causeCode = (err as { cause?: { code?: string } })?.cause?.code;
  const message =
    lower.includes("fetch failed") && !lower.includes("supabase") && !lower.includes("gemini")
      ? `Upstream network request failed${causeCode ? ` (${causeCode})` : ""}. Check that Supabase is not paused and all service URLs in Vercel are valid.`
      : rawMessage;
  const status = (err as { status?: number })?.status || 500;
  if (status >= 500) {
    console.error("[API Error]", err);
  }
  return NextResponse.json({ error: message }, { status });
}

export class HttpError extends Error {
  public readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
