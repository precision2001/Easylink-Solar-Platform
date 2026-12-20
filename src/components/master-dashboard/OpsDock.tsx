"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { GEM_H, OpsDockGem } from "./OpsDockGem";

/** Loaded only when the chats panel opens, so other pages don't carry it. */
const WebChatOps = dynamic(() => import("./WebChatOps").then((m) => m.WebChatOps), { ssr: false });

/**
 * Always-visible dock on the Ops (master) pages: website chats waiting for a
 * reply, and everything else waiting on EasyLink staff ("Action needed"),
 * urgent first. Shown only to signed-in staff; refreshes every 30 seconds.
 */
type Item = { key: string; level: "urgent" | "important"; count: number; title: string; detail: string; href: string };

export function OpsDock() {
  const pathname = usePathname() ?? "";
  const onOps = pathname.startsWith("/master");
  const [items, setItems] = useState<Item[] | null>(null);
  const [open, setOpen] = useState<"actions" | "chats" | null>(null);
  // Where the gem that opened the panel sits, so the panel opens beside it.
  const [anchor, setAnchor] = useState<DOMRect | null>(null);

  const toggle = (which: "actions" | "chats", rect: DOMRect) => {
    setAnchor(rect);
    setOpen((o) => (o === which ? null : which));
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const load = useCallback(async () => {
    const [ops, ai] = await Promise.all([
      fetch("/api/admin/cc/ops/action-items", { cache: "no-store" }).catch(() => null),
      fetch("/api/admin/ai/inbox?status=open&kind=proposal&limit=200", { cache: "no-store" }).catch(() => null),
    ]);
    // Not staff, or the list couldn't load: show nothing rather than a false "Nothing waiting".
    if (!ops || !ops.ok) { setItems(null); return; }
    const list = ((await ops.json().catch(() => ({}))) as { data?: Item[] }).data ?? [];
    const proposals = ai?.ok ? (((await ai.json().catch(() => ({}))) as { data?: unknown[] }).data ?? []).length : 0;
    if (proposals) list.push({ key: "ai", level: "important", count: proposals, title: "AI proposals to approve", detail: "EasyLink AI is waiting for a person to approve, edit or reject.", href: "/master/ai-approvals" });
    setItems(list);
  }, []);

  useEffect(() => {
    if (!onOps) return;
    void load();
    const t = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 30_000);
    return () => clearInterval(t);
  }, [onOps, load]);

  if (!onOps || !items) return null;
  const chats = items.find((i) => i.key === "chats")?.count ?? 0;
  const actions = items.filter((i) => i.key !== "chats");
  const urgent = actions.filter((i) => i.level === "urgent").reduce((n, i) => n + i.count, 0);
  const total = actions.reduce((n, i) => n + i.count, 0);

  return (
    <>
      <div aria-label="Waiting on EasyLink" role="group">
        <OpsDockGem
          storageKey="easylink-ops-gem-chats"
          defaultLeft={20}
          defaultBottom={20 + GEM_H + 12}
          icon="chat"
          label="CHATS"
          value={String(chats)}
          tone={chats ? "alert" : "idle"}
          ariaLabel={chats ? `Chats, ${chats} waiting` : "Chats"}
          expanded={open === "chats"}
          onActivate={(r) => toggle("chats", r)}
        />
        <OpsDockGem
          storageKey="easylink-ops-gem-actions"
          defaultLeft={20}
          defaultBottom={20}
          icon={total ? "warning" : "check"}
          label={total ? "ACTION" : "ALL CLEAR"}
          value={total ? String(total) : "0"}
          tone={urgent ? "alert" : total ? "warn" : "ok"}
          ariaLabel={total ? `Action needed, ${total}${urgent ? `, ${urgent} urgent` : ""}` : "Nothing waiting"}
          expanded={open === "actions"}
          onActivate={(r) => toggle("actions", r)}
        />
      </div>

      {open && (
        <div role="dialog" aria-label={open === "chats" ? "Website & WhatsApp chats" : "Action needed"} style={panelStyle(anchor)} className="fixed z-[110] overflow-y-auto rounded-2xl border border-[#CBD5E1] bg-white shadow-2xl">
          <div className="sticky top-0 flex items-center justify-between border-b border-[#E3E8EF] bg-white px-4 py-2.5">
            <strong className="text-[16px]">{open === "chats" ? "Website & WhatsApp chats" : "Action needed"}</strong>
            <button type="button" onClick={() => setOpen(null)} className="rounded-lg px-2 py-1 text-[20px] leading-none" aria-label="Close">×</button>
          </div>
          {open === "chats" ? <WebChatOps /> : (
            <ul className="m-0 grid list-none gap-2 p-4">
              {actions.length === 0 && <li className="text-[14px] text-[#166534]">Nothing is waiting on EasyLink right now.</li>}
              {(["urgent", "important"] as const).flatMap((level) => actions.filter((i) => i.level === level)).map((i) => (
                <li key={i.key} className={`rounded-xl border-l-4 bg-[#F8FAFC] p-3 ${i.level === "urgent" ? "border-[#DC2626]" : "border-[#F59E0B]"}`}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <strong className="text-[14.5px]">{i.title} <span className={`ml-1 rounded-full px-2 py-0.5 text-[12px] text-white ${i.level === "urgent" ? "bg-[#DC2626]" : "bg-[#D97706]"}`}>{i.count}</span></strong>
                    <span className="text-[11.5px] font-bold uppercase tracking-wide text-[#64748B]">{i.level}</span>
                  </div>
                  <p className="m-0 mt-1 text-[13px] text-[#475569]">{i.detail}</p>
                  <Link href={i.href} onClick={() => setOpen(null)} className="mt-1 inline-block text-[13px] font-semibold text-[#1565C0]">Go to it →</Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Open the panel beside the gem: to its right when the gem is on the left half
 * of the screen, to its left otherwise; bottom-aligned with the gem, and kept
 * on screen. Falls back to the old bottom-left spot before a gem is known.
 */
function panelStyle(a: DOMRect | null): React.CSSProperties {
  const M = 12;
  if (!a || typeof window === "undefined") {
    return { left: 20, bottom: 20 + GEM_H * 2 + 24, width: "min(960px, calc(100vw - 2.5rem))", maxHeight: "calc(100vh - 16rem)" };
  }
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const height = Math.min(vh - 2 * M, 720);
  const onLeft = a.left + a.width / 2 < vw / 2;
  const room = onLeft ? vw - a.right - 2 * M : a.left - 2 * M;
  // Not enough room beside the gem (phones): use the full width instead.
  if (room < 360) {
    const width = vw - 2 * M;
    const openUp = a.top + a.height / 2 > vh / 2;
    return openUp
      ? { left: M, bottom: vh - a.top + M, width, maxHeight: Math.max(200, a.top - 2 * M) }
      : { left: M, top: a.bottom + M, width, maxHeight: Math.max(200, vh - a.bottom - 2 * M) };
  }
  const width = Math.min(960, room);
  const left = onLeft ? a.right + M : a.left - M - width;
  const top = Math.min(Math.max(M, a.bottom - height), vh - height - M);
  return { left, top, width, maxHeight: height };
}
