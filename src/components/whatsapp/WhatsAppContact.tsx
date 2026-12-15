/**
 * "Chat on WhatsApp" with EasyLink Solar (02 9163 8128). Messages land in the Ops
 * inbox, filed on the customer's lead, and are answered by the EasyLink team.
 *
 * Each placement pre-fills the first message with where the person came from
 * (`context`), so staff see it the moment the WhatsApp arrives. The person can edit
 * it before sending; nothing is sent until they tap Send in WhatsApp.
 *
 * Three looks:
 * - `card`: a full-width panel with icon, title, line and a pill button.
 * - `pill`: a compact button.
 * - `link`: a quiet text link with the icon (footer, small print).
 * `tone="dark"` suits dark backgrounds.
 */
export const WHATSAPP_NUMBER = "61291638128";
export const WHATSAPP_DISPLAY = "02 9163 8128";

export function whatsappHref(message?: string): string {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message.slice(0, 500))}` : base;
}

/** An original speech bubble with three dots (not WhatsApp's logo). */
function ChatGlyph({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none">
      <path
        d="M12 3.25c4.97 0 9 3.47 9 7.75s-4.03 7.75-9 7.75c-.98 0-1.93-.13-2.82-.38L4.5 20.5l1.2-3.66C4.03 15.43 3 13.32 3 11c0-4.28 4.03-7.75 9-7.75Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="8.4" cy="11" r="1.15" fill="currentColor" />
      <circle cx="12" cy="11" r="1.15" fill="currentColor" />
      <circle cx="15.6" cy="11" r="1.15" fill="currentColor" />
    </svg>
  );
}

function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className} fill="none">
      <path d="M7 5l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

type Props = {
  /** The first message, pre-filled. Say where they are, e.g. "I'm looking at my quote." */
  context?: string;
  variant?: "card" | "pill" | "link";
  tone?: "light" | "dark";
  title?: string;
  line?: string;
  className?: string;
};

export function WhatsAppContact({
  context,
  variant = "card",
  tone = "light",
  title = "Chat with us on WhatsApp",
  line = "Message the EasyLink Solar team. A real person replies, and your chat stays with your project.",
  className = "",
}: Props) {
  const href = whatsappHref(context ? `Hi EasyLink Solar, ${context}` : undefined);
  const dark = tone === "dark";
  const common = { href, target: "_blank", rel: "noopener noreferrer", "data-whatsapp": variant } as const;

  if (variant === "link") {
    return (
      <a
        {...common}
        aria-label={`Chat with EasyLink Solar on WhatsApp, ${WHATSAPP_DISPLAY} (opens WhatsApp)`}
        className={`group inline-flex items-center gap-1.5 font-semibold no-underline transition ${dark ? "text-emerald-300 hover:text-emerald-200" : "text-[#0B6B47] hover:text-[#075437]"} ${className}`}
      >
        <ChatGlyph className="size-[18px] shrink-0" />
        <span className="underline-offset-4 group-hover:underline">WhatsApp {WHATSAPP_DISPLAY}</span>
      </a>
    );
  }

  if (variant === "pill") {
    return (
      <a
        {...common}
        aria-label="Chat with EasyLink Solar on WhatsApp (opens WhatsApp)"
        className={`group inline-flex min-h-11 items-center gap-2 rounded-full bg-linear-to-b from-[#1FAF6B] to-[#0E8A52] px-4 pr-3 text-[15px] font-semibold text-white no-underline shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_16px_-6px_rgba(14,138,82,0.65)] ring-1 ring-[#0B7445]/40 transition hover:-translate-y-px hover:shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_10px_22px_-8px_rgba(14,138,82,0.7)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8A52] ${className}`}
      >
        <ChatGlyph className="size-5 shrink-0" />
        Chat on WhatsApp
        <Arrow className="size-4 shrink-0 opacity-80 transition group-hover:translate-x-0.5" />
      </a>
    );
  }

  return (
    <a
      {...common}
      aria-label={`${title}: ${WHATSAPP_DISPLAY} (opens WhatsApp)`}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl p-4 no-underline transition sm:p-5 ${
        dark
          ? "border border-white/12 bg-white/[0.06] text-white backdrop-blur hover:bg-white/[0.09]"
          : "border border-[#D7EBDF] bg-linear-to-br from-white via-white to-[#EEF9F2] text-[#0F1E17] shadow-[0_1px_2px_rgba(15,30,23,0.05)] hover:border-[#A9D9BC] hover:shadow-[0_14px_30px_-18px_rgba(14,138,82,0.55)]"
      } focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8A52] ${className}`}
    >
      {/* soft glow in the corner */}
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 size-40 rounded-full bg-[#22C55E]/10 blur-2xl transition group-hover:bg-[#22C55E]/20" />
      <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-linear-to-b from-[#1FAF6B] to-[#0E8A52] text-white shadow-[0_1px_0_rgba(255,255,255,0.3)_inset,0_8px_18px_-8px_rgba(14,138,82,0.8)]">
        <ChatGlyph className="size-6" />
        <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 size-3 rounded-full border-2 border-white bg-[#4ADE80]" />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-[16px] font-bold leading-snug tracking-[-0.01em]">{title}</span>
        <span className={`mt-0.5 block text-[13.5px] leading-snug ${dark ? "text-white/70" : "text-[#4A5D53]"}`}>{line}</span>
        <span className={`mt-1 block text-[12.5px] font-semibold ${dark ? "text-emerald-300" : "text-[#0B6B47]"}`}>{WHATSAPP_DISPLAY}</span>
      </span>
      <span className="relative hidden shrink-0 items-center gap-1 rounded-full bg-[#0E8A52] px-3.5 py-2 text-[14px] font-semibold text-white transition group-hover:bg-[#0B7445] sm:inline-flex">
        Open WhatsApp
        <Arrow className="size-4 transition group-hover:translate-x-0.5" />
      </span>
      <Arrow className={`relative size-5 shrink-0 sm:hidden ${dark ? "text-white/70" : "text-[#0B6B47]"}`} />
    </a>
  );
}
