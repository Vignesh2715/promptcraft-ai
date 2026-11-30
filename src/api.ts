// One helper for every call to our server. Cookies (login) are sent automatically on the same origin.
export async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const r = await fetch("/api/" + path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || "Request failed");
  return d as T;
}
