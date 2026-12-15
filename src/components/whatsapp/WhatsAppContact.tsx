import "./whatsapp-contact.css";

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
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} fill="none" width="18" height="18">
      <path d="M12 3.25c4.97 0 9 3.47 9 7.75s-4.03 7.75-9 7.75c-.98 0-1.93-.13-2.82-.38L4.5 20.5l1.2-3.66C4.03 15.43 3 13.32 3 11c0-4.28 4.03-7.75 9-7.75Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <circle cx="8.4" cy="11" r="1.15" fill="currentColor" />
      <circle cx="12" cy="11" r="1.15" fill="currentColor" />
      <circle cx="15.6" cy="11" r="1.15" fill="currentColor" />
    </svg>
  );
}

function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className={className} fill="none" width="16" height="16">
      <path d="M4 10h11M11 5l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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
  line = "Message the EasyLink Solar team, and your chat stays with your project.",
  className = "",
}: Props) {
  const href = whatsappHref(context ? `Hi EasyLink Solar, ${context}` : undefined);
  const dark = tone === "dark";
  const common = { href, target: "_blank", rel: "noopener noreferrer", "data-whatsapp": variant } as const;

  if (variant === "link") {
    return (
      <a {...common} aria-label={`Chat with EasyLink Solar on WhatsApp, ${WHATSAPP_DISPLAY} (opens WhatsApp)`} className={`ewa-link ${dark ? "ewa-on-dark" : ""} ${className}`}>
        <span className="ewa-link-badge"><ChatGlyph /><b aria-hidden="true" /></span>
        <span>WhatsApp {WHATSAPP_DISPLAY}</span>
      </a>
    );
  }

  if (variant === "pill") {
    return (
      <a {...common} aria-label="Chat with EasyLink Solar on WhatsApp (opens WhatsApp)" className={`ewa-pill ${className}`}>
        <span className="ewa-pill-badge"><ChatGlyph /></span>
        Chat on WhatsApp
        <Arrow className="ewa-arrow" />
      </a>
    );
  }

  return (
    <a {...common} aria-label={`${title}: ${WHATSAPP_DISPLAY} (opens WhatsApp)`} className={`ewa-card ${dark ? "ewa-dark" : "ewa-light"} ${className}`}>
      <span className="ewa-icon" aria-hidden="true">
        <span className="ewa-dots"><i /><i /><i /></span>
      </span>
      <span className="ewa-text">
        <span className="ewa-title">{title}</span>
        <span className="ewa-line">{line}</span>
        <span className="ewa-live"><b aria-hidden="true" />{WHATSAPP_DISPLAY} · a real person replies</span>
      </span>
      <span className="ewa-go">Open WhatsApp <Arrow className="ewa-arrow" /></span>
      <Arrow className="ewa-chev" />
    </a>
  );
}
