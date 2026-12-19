"use client";

export class ApiError extends Error {
  status: number;
  code?: string;
  missing?: string[];
  constructor(message: string, status: number, code?: string, missing?: string[]) {
    super(message);
    this.status = status;
    this.code = code;
    this.missing = missing;
  }
}

export async function apiFetch<T = unknown>(
  url: string,
  options: RequestInit & { token?: string | null; workspaceId?: string | null } = {}
): Promise<T> {
  const { token, workspaceId, headers, ...rest } = options;
  const h = new Headers(headers);

  if (token) h.set("Authorization", `Bearer ${token}`);
  if (workspaceId) h.set("x-workspace-id", workspaceId);
  if (!(rest.body instanceof FormData) && !h.has("Content-Type") && rest.body) {
    h.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...rest, headers: h });
  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => ({}))
    : null;

  if (!res.ok) {
    throw new ApiError(
      data?.error || `Request failed (${res.status})`,
      res.status,
      data?.code,
      data?.missing
    );
  }

  return data as T;
}
