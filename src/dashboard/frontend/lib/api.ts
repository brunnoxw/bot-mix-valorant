import { toast } from "sonner";

export class ApiError extends Error {
  status: number;
  code?: string;
  issues?: { path: string; message: string }[];
  constructor(status: number, message: string, code?: string, issues?: ApiError["issues"]) {
    super(message);
    this.status = status;
    this.code = code;
    this.issues = issues;
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  form?: FormData;
  signal?: AbortSignal;
  silent?: boolean;
};

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(opts.body);
  }

  const res = await fetch(path, {
    method: opts.method ?? (body ? "POST" : "GET"),
    headers,
    body,
    credentials: "same-origin",
    cache: "no-store",
    signal: opts.signal,
  });

  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && typeof window !== "undefined") {
    window.location.href = `/?erro=${data?.error === "acesso_revogado" ? "acesso_revogado" : "sessao"}`;
  }
  if (!res.ok) {
    const err = new ApiError(res.status, data?.message ?? "Algo deu errado.", data?.error, data?.issues);
    if (res.status === 403 && data?.permissionDenied && !opts.silent) toast.error(err.message);
    throw err;
  }
  return data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Algo deu errado.");
