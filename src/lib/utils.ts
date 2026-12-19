import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 48);
  return base || "agent";
}

export function uniqueSlug(name: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${slugify(name)}-${rand}`;
}

export function csvEscape(value: unknown): string {
  const str = value == null ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(csvEscape).join(",");
  const bodyLines = rows.map((row) => row.map(csvEscape).join(","));
  return [headerLine, ...bodyLines].join("\r\n");
}

export function getAppUrl(): string {
  if (typeof window !== "undefined") return window.location.origin;
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isValidExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Basic SSRF protection: block loopback and private ranges
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "169.254.169.254"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const DEFAULT_THEME = {
  primaryColor: "#6366f1",
  backgroundColor: "#ffffff",
  userBubbleColor: "#6366f1",
  botBubbleColor: "#f1f5f9",
  textColor: "#0f172a",
  welcomeMessage: "Hi! How can I help you today?",
  bubblePosition: "bottom-right" as const,
  launcherLabel: "Chat with us",
  allowedDomains: [] as string[],
};

export const DEFAULT_BUSINESS_HOURS = {
  enabled: false,
  timezone: "Asia/Kolkata",
  start: "09:00",
  end: "18:00",
  days: [1, 2, 3, 4, 5],
};

export const DEFAULT_LEAD_CONFIG = {
  enabled: true,
  promptAfterMessages: 2,
  fields: [
    { key: "name", label: "Full Name", type: "text" as const, required: true },
    { key: "email", label: "Email", type: "email" as const, required: true },
    { key: "phone", label: "Phone Number", type: "tel" as const, required: false },
  ],
};

export const DEFAULT_GUARDRAILS = {
  allowedTopics: [] as string[],
  blockedWords: [] as string[],
  refusalMessage:
    "I can only help with questions related to this business and my trained knowledge base.",
  promptInjectionProtection: true,
  neverRevealSystemPrompt: true,
};
