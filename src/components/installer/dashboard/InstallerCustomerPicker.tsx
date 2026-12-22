"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icon from "@/components/ui/Icons";

export type PickerCustomer = {
  id: string;
  initials: string;
  name: string;
  email?: string | null;
};

/**
 * Chooses the customer shown on Home. Replaces the second dark sidebar, so
 * the installer portal has one menu, the same as the Operations portal.
 */
export function InstallerCustomerPicker({
  customers,
  selectedId,
  loading,
  onSelect,
  onRefresh,
}: {
  customers: PickerCustomer[];
  selectedId: string;
  loading: boolean;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const selected = customers.find((c) => c.id === selectedId) ?? null;

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.initials.toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q),
    );
  }, [customers, query]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (id: string) => {
    onSelect(id);
    setOpen(false);
    setQuery("");
    buttonRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="relative w-full sm:w-[340px]">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={selected ? `Customer: ${selected.name}. Change customer` : "Choose a customer"}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-full items-center gap-2.5 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-left hover:bg-[#F8FAFC]"
      >
        <Initials text={selected?.initials ?? "–"} />
        <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#0F172A]" data-clarity-mask="true">
          {selected?.name ?? (loading ? "Loading customers…" : "Choose a customer")}
        </span>
        <span className="shrink-0 text-[12px] text-[#5B6B80]">{customers.length || ""}</span>
        <svg viewBox="0 0 24 24" className={`size-4 shrink-0 text-[#5B6B80] transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          id={panelId}
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-[14px] border border-[#E3E8EF] bg-white shadow-[0_16px_40px_rgba(15,23,42,0.18)]"
        >
          <div className="flex items-center gap-2 border-b border-[#EEF2F6] p-2.5">
            <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-[9px] border border-[#CBD5E1] px-3">
              <Icon name="Search" className="size-4 shrink-0 text-[#5B6B80]" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && shown[0]) choose(shown[0].id);
                }}
                placeholder="Search customers"
                autoComplete="off"
                aria-label="Search customers"
                className="min-w-0 flex-1 bg-transparent text-[14px] text-[#0F172A] outline-none placeholder:text-[#5B6B80]"
              />
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="h-10 shrink-0 rounded-[9px] border border-[#CBD5E1] bg-white px-3 text-[13px] font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              aria-label="Refresh customer list"
            >
              Refresh
            </button>
          </div>
          <ul aria-label="Customer list" className="m-0 max-h-[min(360px,50vh)] list-none overflow-y-auto overscroll-contain p-1.5">
            {shown.length === 0 ? (
              <li className="px-3 py-4 text-[13px] text-[#5B6B80]">
                {loading ? "Loading customers…" : customers.length === 0 ? "No customers yet." : "No matches."}
              </li>
            ) : null}
            {shown.map((c) => {
              const active = c.id === selectedId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => choose(c.id)}
                    className={`flex min-h-11 w-full min-w-0 items-center gap-2.5 rounded-[9px] px-2.5 py-1.5 text-left ${active ? "bg-[#FFF4E5]" : "hover:bg-[#F1F5F9]"}`}
                  >
                    <Initials text={c.initials} />
                    <span className="min-w-0 flex-1" data-clarity-mask="true">
                      <span className="block truncate text-[14px] font-semibold text-[#0F172A]">{c.name}</span>
                      {c.email && c.email !== c.name ? (
                        <span className="block truncate text-[12px] text-[#5B6B80]">{c.email}</span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function Initials({ text }: { text: string }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#FFE7C2] text-[11px] font-bold text-[#3B1D00]" aria-hidden="true">
      {text}
    </span>
  );
}
