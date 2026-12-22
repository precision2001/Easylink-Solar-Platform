"use client";

import { toast } from "react-toastify";
import { copyLeadBookingLink } from "@/lib/booking/copy-link-client";
import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { PipelineLeadCard, leadCardView } from "@/components/master-dashboard/quotes-leads/PipelineLeadCard";
import type { CardFaceSize } from "@/components/pipeline/ProjectCard";
import { FocusLanes, type FocusLane } from "@/components/pipeline/FocusLanes";
import { StageRail, type RailLane } from "@/components/pipeline/StageRail";
import { CardSizeToggle, StageJump, stageBoard, stageColumnId, useCardSize } from "@/components/pipeline/StageJump";
import { STAGE_ACCENT } from "@/lib/admin/pipeline-card";
import {
  LEAD_STAGES,
  LEAD_STAGE_LABEL,
  compactAud,
  type BoardColumn,
  type LeadStage,
  type PipelineLead,
} from "@/lib/admin/leads-pipeline";

/** One colour per stage, used for the board header dot and the table's stage pill. */
export const STAGE_DOT: Record<LeadStage, string> = {
  NEW_LEAD: "#64748B",
  APPOINTMENT: "#2563EB",
  SITE_ASSESSMENT: "#4F46E5",
  DESIGNING: "#7C3AED",
  PROPOSAL_SENT: "#D97706",
  DEPOSIT_PAID: "#059669",
  INSTALLING: "#0284C7",
  PAYMENT_COMPLETED: "#16A34A",
};

/** Moving cards: by hand (drag, or the card's menu) and by AI. */
export type BoardMoves = {
  /** Staff moved the card to a stage. */
  onMove: (lead: PipelineLead, stage: LeadStage) => void;
  /** Staff asked the AI to place this card. */
  onAiPlace: (lead: PipelineLead) => void;
  /** Leads with a move or AI check in flight. */
  busy: ReadonlySet<string>;
};

const DRAG_TYPE = "application/x-easylink-lead";

function CardMenu({ lead, moves }: { lead: PipelineLead; moves: BoardMoves }) {
  const [open, setOpen] = useState(false);
  // The menu floats over the page (fixed), so a column's own scroll can't clip it.
  const [at, setAt] = useState<{ top: number; left: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    // Scrolling the menu itself keeps it open; any other scroll closes it.
    const shut = (e: Event) => {
      if (e.target instanceof Node && ref.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("resize", shut);
    window.addEventListener("scroll", shut, true);
    return () => {
      window.removeEventListener("resize", shut);
      window.removeEventListener("scroll", shut, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !ref.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  const item =
    "block w-full rounded-[6px] px-2.5 py-1.5 text-left text-[12.5px] hover:bg-[#1a3050] disabled:cursor-default disabled:text-[#6a80a0] disabled:hover:bg-transparent";
  return (
    <div ref={ref} className="relative" data-lane-menu>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Move ${lead.customerName}`}
        disabled={moves.busy.has(lead.id)}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt({
            top: Math.min(r.bottom + 4, window.innerHeight - 380),
            left: Math.max(8, Math.min(r.right - 196, window.innerWidth - 204)),
          });
          setOpen((o) => !o);
        }}
        className="flex size-[26px] items-center justify-center rounded-[7px] bg-[#08101f]/75 text-[16px] font-bold leading-none text-[#c9d6ea] hover:bg-[#1a3050] disabled:opacity-40"
      >
        ⋯
      </button>
      {open ? (
        <div
          role="menu"
          style={at ? { top: Math.max(8, at.top), left: at.left } : undefined}
          className="fixed z-[1100] max-h-[372px] w-[196px] overflow-y-auto rounded-[10px] border border-[#1CB0E2]/40 bg-[#0a1628] p-1 shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
        >
          <button
            type="button"
            role="menuitem"
            className={`${item} font-semibold text-[#FFE135]`}
            onClick={() => {
              setOpen(false);
              moves.onAiPlace(lead);
            }}
          >
            ✦ Let AI place it
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${item} text-[#e8f0ff]`}
            onClick={() => {
              setOpen(false);
              void copyLeadBookingLink("admin", lead.id)
                .then(() => toast.success(`Booking link for ${lead.customerName ?? "this customer"} copied.`))
                .catch((err: unknown) => toast.error(err instanceof Error ? err.message : "Couldn't copy the booking link."));
            }}
          >
            Copy booking link
          </button>
          <div className="my-1 border-t border-[#1CB0E2]/20" />
          <span className="block px-2.5 pb-0.5 pt-1 text-[11px] font-semibold uppercase tracking-wide text-[#6a80a0]">
            Move to
          </span>
          {LEAD_STAGES.map((st) => (
            <button
              key={st}
              type="button"
              role="menuitem"
              disabled={st === lead.stage}
              className={`${item} flex items-center gap-2 text-[#e8f0ff]`}
              onClick={() => {
                setOpen(false);
                moves.onMove(lead, st);
              }}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ background: STAGE_DOT[st] }}
              />
              {LEAD_STAGE_LABEL[st]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function Card({ lead, moves, size }: { lead: PipelineLead; moves?: BoardMoves; size: CardFaceSize }) {
  const busy = moves?.busy.has(lead.id) ?? false;
  return (
    <div
      draggable={Boolean(moves) && !busy}
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, lead.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`group relative h-full min-h-0 ${moves && !busy ? "cursor-grab active:cursor-grabbing" : ""} ${busy ? "opacity-60" : ""}`}
    >
      <PipelineLeadCard lead={lead} busy={busy} menuSpace={!!moves} size={size} />
      {moves ? (
        <div
          className={`absolute z-10 ${
            size === "small"
              ? "right-1 top-1/2 -translate-y-1/2 transition-opacity [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
              : "right-1.5 top-1.5"
          }`}
        >
          <CardMenu lead={lead} moves={moves} />
        </div>
      ) : null}
    </div>
  );
}

export function PipelineBoard({
  columns,
  error,
  selected,
  onSelect,
  hint = "Open leads, most urgent first. Select a stage to see all of its leads below.",
  moves,
}: {
  columns: BoardColumn[] | null;
  /** The line beside the title. */
  hint?: string;
  /** When given, cards can be dragged between stages, moved from their menu, or placed by AI. */
  moves?: BoardMoves;
  error: string | null;
  selected: LeadStage | null;
  /** Clicking a column header filters the leads table to that stage (again to clear). */
  onSelect: (stage: LeadStage | null) => void;
}) {
  const [dropOn, setDropOn] = useState<LeadStage | null>(null);
  const [size, setSize] = useCardSize();
  const dropProps = (stage: LeadStage): HTMLAttributes<HTMLElement> =>
    moves
      ? {
          onDragOver: (e) => {
            if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (dropOn !== stage) setDropOn(stage);
          },
          onDragLeave: (e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropOn(null);
          },
          onDrop: (e) => {
            e.preventDefault();
            setDropOn(null);
            const id = e.dataTransfer.getData(DRAG_TYPE);
            const lead = (columns ?? []).flatMap((c) => c.cards).find((l) => l.id === id);
            if (lead && lead.stage !== stage) moves.onMove(lead, stage);
          },
        }
      : {};
  return (
    <section aria-labelledby="board-title" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          id="board-title"
          className="m-0 font-source-sans text-[19px] font-bold text-[#0F172A]"
        >
          Pipeline
        </h2>
        <p className="m-0 text-[12.5px] text-[#5B6B80]">{hint}</p>
        <span className="ml-auto">
          <CardSizeToggle size={size} onChange={setSize} />
        </span>
      </div>
      {error ? (
        <p
          role="alert"
          className="m-0 rounded-[10px] bg-[#FEE2E2] px-3 py-2 text-[13px] font-semibold text-[#991B1B]"
        >
          {error}
        </p>
      ) : null}
      {size === "focus" && columns ? (
        <FocusLanes
          boardId="ops-pipeline"
          lanes={columns.map((col, i): FocusLane => {
            const items = col.cards.map((lead) => ({ id: lead.id, view: leadCardView(lead), lead }));
            return {
              key: col.stage,
              n: i + 1,
              label: col.label,
              count: col.count,
              valueText: col.value ? compactAud(col.value) : null,
              accent: STAGE_ACCENT[col.stage],
              lateCount: items.filter((it) => it.view.status?.tone === "late").length,
              items,
              more: Math.max(0, col.count - col.cards.length),
              onMore: () => onSelect(col.stage),
            };
          })}
          renderCard={(lane, item, face) => {
            const lead = (item as { lead?: PipelineLead }).lead;
            return lead ? <Card lead={lead} moves={moves} size={face} /> : null;
          }}
          laneProps={(key) => dropProps(key as LeadStage)}
          isDropTarget={(key) => dropOn === key}
        />
      ) : null}
      {size === "rail" && columns ? (
        <StageRail
          lanes={columns.map((col, i): RailLane => ({
            key: col.stage,
            n: i + 1,
            label: col.label,
            count: col.count,
            valueText: col.value ? compactAud(col.value) : null,
            accent: STAGE_ACCENT[col.stage],
            onMore: () => onSelect(col.stage),
            items: col.cards.map((lead) => {
              const view = leadCardView(lead);
              const owner = lead.owner ? `${lead.owner.firstName} ${lead.owner.lastName}`.trim() : null;
              return {
                id: lead.id,
                view,
                date: lead.createdAt ? new Date(lead.createdAt) : null,
                ownerKey: lead.owner?.id ?? null,
                ownerName: owner,
                value: lead.selectedQuote ? lead.selectedQuote.totalCents / 100 : (lead.estimatedValue ?? 0),
                search: [lead.customerName, view.suburbLine, lead.address, view.typeLabel, owner, lead.source].filter(Boolean).join(" ").toLowerCase(),
              };
            }),
          }))}
          onMove={
            moves
              ? (ids, to) => {
                  const all = columns.flatMap((c) => c.cards);
                  ids.forEach((id) => {
                    const lead = all.find((l) => l.id === id);
                    if (lead && lead.stage !== to) moves.onMove(lead, to as LeadStage);
                  });
                }
              : undefined
          }
        />
      ) : null}
      {size !== "focus" && size !== "rail" && columns ? (
        <StageJump
          boardId="ops-pipeline"
          stages={columns.map((c) => ({ key: c.stage, label: c.label, count: c.count, accent: STAGE_ACCENT[c.stage] }))}
        />
      ) : null}
      {(size !== "focus" && size !== "rail") || !columns ? (
      <div className={stageBoard.board}>
          {(columns ?? []).map((col) => {
            const active = selected === col.stage;
            const empty = col.count === 0;
            return (
              <div
                key={col.stage}
                id={stageColumnId("ops-pipeline", col.stage)}
                onDragOver={
                  moves
                    ? (e) => {
                        if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "move";
                        if (dropOn !== col.stage) setDropOn(col.stage);
                      }
                    : undefined
                }
                onDragLeave={
                  moves
                    ? (e) =>
                        !e.currentTarget.contains(e.relatedTarget as Node) &&
                        setDropOn(null)
                    : undefined
                }
                onDrop={
                  moves
                    ? (e) => {
                        e.preventDefault();
                        setDropOn(null);
                        const id = e.dataTransfer.getData(DRAG_TYPE);
                        const lead = (columns ?? [])
                          .flatMap((c) => c.cards)
                          .find((l) => l.id === id);
                        if (lead && lead.stage !== col.stage)
                          moves.onMove(lead, col.stage);
                      }
                    : undefined
                }
                className={`${stageBoard.column} transition-colors ${
                  dropOn === col.stage
                    ? "bg-[#FFF3DF] ring-2 ring-[#F68A0A]"
                    : active
                      ? "bg-[#E0EAFF] ring-2 ring-[#2563EB]"
                      : "bg-[#EDF1F6]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelect(active ? null : col.stage)}
                  className="flex flex-col gap-0.5 rounded-[8px] px-1.5 py-1 text-left hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ background: STAGE_DOT[col.stage] }}
                    />
                    <span className="min-w-0 flex-grow truncate text-[12.5px] font-bold text-[#1E293B]" title={col.label}>
                      {col.label}
                    </span>
                    <span className="rounded-full bg-white px-1.5 text-[11.5px] font-bold tabular-nums text-[#334155]">
                      {col.count}
                    </span>
                  </span>
                  <span className="h-[15px] pl-3.5 text-[11.5px] tabular-nums text-[#5B6B80]">
                    {compactAud(col.value)}
                  </span>
                </button>
                {col.cards.length ? (
                  <div className={`${stageBoard.list} ${size === "small" ? stageBoard.listSmall : ""}`}>
                    {col.cards.map((lead) => (
                      <Card key={lead.id} lead={lead} moves={moves} size="full" />
                    ))}
                  </div>
                ) : null}
                {col.count > col.cards.length ? (
                  <button
                    type="button"
                    onClick={() => onSelect(col.stage)}
                    className="rounded-[8px] px-1.5 py-1 text-left text-[12px] font-semibold text-[#1D4ED8] hover:bg-white/60"
                  >
                    See all {col.count}
                  </button>
                ) : null}
                {empty ? (
                  <span className="px-1.5 text-[12px] text-[#94A3B8]">
                    No leads
                  </span>
                ) : null}
              </div>
            );
          })}
          {columns === null && !error
            ? Array.from({ length: 8 }, (_, i) => (
                <div key={i} className={`${stageBoard.column} animate-pulse bg-[#EDF1F6]`} />
              ))
            : null}
      </div>
      ) : null}
    </section>
  );
}
