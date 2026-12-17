/** GET from the Operations control panels API, with the backend's own message when it refuses. */
export async function getControlPanels<T>(path: string, signal?: AbortSignal): Promise<{ data: T; total: number }> {
  const r = await fetch(`/api/admin/control-panels${path}`, { cache: "no-store", signal });
  const b = await r.json().catch(() => null);
  if (!r.ok || !b?.success) throw new Error(b?.message || "Couldn't load control panels. Try again.");
  return { data: b.data as T, total: (b.meta?.pagination?.total as number | undefined) ?? 0 };
}
