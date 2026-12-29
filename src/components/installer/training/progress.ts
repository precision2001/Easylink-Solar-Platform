export type TrainingProgress = { role: string; lessons: string[]; done: string[]; team: { name: string; role: string; joined: boolean; done: number; of: number }[] | null };

export async function fetchTraining(): Promise<TrainingProgress | null> {
  const r = await fetch("/api/installers/training/me", { cache: "no-store" }).catch(() => null);
  if (!r?.ok) return null;
  return ((await r.json().catch(() => null)) as { data?: TrainingProgress } | null)?.data ?? null;
}

export async function saveLesson(lesson: string): Promise<boolean> {
  const r = await fetch(`/api/installers/training/me/${encodeURIComponent(lesson)}`, { method: "PUT" }).catch(() => null);
  return !!r?.ok;
}
