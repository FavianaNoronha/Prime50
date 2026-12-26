"use client";
/** Thrown when the request never reached the server, so it is safe to send again. */
export class OfflineError extends Error {}

/** JSON call from the browser. Throws an Error whose message can be shown to the person. */
export async function call<T = Record<string, unknown>>(url: string, method = "GET", data?: unknown, patience?: number): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, signal: patience ? AbortSignal.timeout(patience) : undefined,
      headers: data instanceof FormData || data === undefined ? undefined : { "Content-Type": "application/json" },
      body: data instanceof FormData ? data : data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new OfflineError("No connection. Check your internet and try again.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? "Something went wrong. Please try again.");
  return json as T;
}
