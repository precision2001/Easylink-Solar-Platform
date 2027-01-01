"use client";

import { useState } from "react";
import Icon, { IconType } from "@/components/ui/Icons";
import { socialShareUrl } from "@/lib/customers/referrals";

const SOCIAL = [
  {
    label: "Facebook",
    color: "text-facebook",
    icon: "BlogDetailShareFacebook" as IconType,
  },
  {
    label: "Twitter",
    color: "text-twitter",
    icon: "BlogDetailShareX" as IconType,
  },
  {
    label: "LinkedIn",
    color: "text-linkedin",
    icon: "BlogDetailShareLinkedin" as IconType,
  },
  {
    label: "Email",
    color: "text-google-red",
    icon: "Mail" as IconType,
  },
] as const;

type Props = {
  /** Null until the share link has been created. */
  shareUrl: string | null;
  loading?: boolean;
  /** Message used by the social intents. */
  shareMessage?: string;
};

const NETWORKS: Record<
  (typeof SOCIAL)[number]["label"],
  "facebook" | "twitter" | "linkedin" | "email"
> = {
  Facebook: "facebook",
  Twitter: "twitter",
  LinkedIn: "linkedin",
  Email: "email",
};

export function ShareJourneyCard({
  shareUrl,
  loading = false,
  shareMessage = "I just designed my solar system with EasyLink — take a look at my savings.",
}: Props) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = (label: (typeof SOCIAL)[number]["label"]) => {
    if (!shareUrl) return;
    const target = socialShareUrl(NETWORKS[label], shareUrl, shareMessage);
    // Email is a mailto: — hand it to the OS handler rather than opening a tab
    // that would be left blank.
    if (NETWORKS[label] === "email") {
      window.location.assign(target);
      return;
    }
    window.open(target, "_blank", "noopener,noreferrer,width=640,height=640");
  };

  return (
    <section aria-labelledby="share-title">
      <h2 id="share-title">Show someone your design</h2>
      <p>Anyone with this link can see your system and savings.</p>
      <div className="mp-link">
        <span>{loading ? "Preparing your link…" : (shareUrl ?? "Share link unavailable")}</span>
        <button type="button" onClick={() => void copy()} disabled={!shareUrl} className="md-btn navy">{copied ? "Copied" : "Copy link"}</button>
      </div>
      <div className="mp-row">
        {SOCIAL.map((s) => (
          <button key={s.label} type="button" onClick={() => share(s.label)} disabled={!shareUrl} className="mp-soc">
            <Icon name={s.icon} className={`size-4 shrink-0 ${s.color}`} aria-hidden />
            {s.label === "Twitter" ? "X" : s.label}
          </button>
        ))}
      </div>
    </section>
  );
}
