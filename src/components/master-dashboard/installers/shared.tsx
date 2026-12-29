"use client";

import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Modal } from "@/components/jobs/ui";

const TZ = "Australia/Sydney";
export const day = (iso: string) => new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
export const time = (iso: string) => new Date(iso).toLocaleString("en-AU", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ });

export async function send<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const r = await fetch(url, { method, cache: "no-store", ...(body !== undefined ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}) });
  const j = (await r.json().catch(() => ({}))) as { data?: T; message?: string };
  if (!r.ok) throw new Error(j.message || "That didn't work. Try again.");
  return j.data as T;
}
export const call = <T,>(path = "", method = "GET", body?: unknown) => send<T>(`/api/admin/installer-admin${path}`, method, body);

export const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] px-4 text-[14px] font-bold disabled:cursor-not-allowed disabled:opacity-50";
export const primary = `${btn} bg-[#F68A0A] text-[#3B1D00] hover:bg-[#FF9A1F]`;
export const secondary = `${btn} border border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#64748B]`;
export const danger = `${btn} border border-[#E9A8A1] bg-white text-[#B42318] hover:bg-[#FEF2F2]`;
export const input = "min-h-11 w-full min-w-0 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[16px] font-normal text-[#0F172A]";
export const area = "min-h-24 w-full rounded-[10px] border border-[#CBD5E1] p-2.5 text-[16px] font-normal text-[#0F172A]";

export function Text({ label, ...p }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex min-w-0 flex-col gap-1 text-[14px] font-semibold text-[#334155]">{label}<input className={input} {...p} /></label>;
}

/** A dialog that saves something: shows its own error and stays open until it works. */
export function Dialog({ title, submit, onClose, onSubmit, children, red, disabled }: { title: string; submit: string; onClose: () => void; onSubmit: (f: FormData) => Promise<void>; children: ReactNode; red?: boolean; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit(new FormData(e.currentTarget));
    } catch (x) {
      setError(x instanceof Error ? x.message : "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      <form className="flex flex-col gap-4" onSubmit={(e) => void go(e)}>
        {children}
        {error ? <p role="alert" className="m-0 text-[14px] text-[#B42318]">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || disabled} className={red ? `${btn} bg-[#B42318] text-white` : primary}>{busy ? "Working…" : submit}</button>
          <button type="button" className={secondary} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
export const para = "m-0 text-[14.5px] leading-[1.5] text-[#334155]";
