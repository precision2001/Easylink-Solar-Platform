"use client";

import { useState } from "react";
import { toast } from "react-toastify";
import {
  buildReferralSignupUrl,
  formatReferralCurrency,
  inviteReferral,
  type ReferralOverview,
} from "@/lib/customers/referrals";

type Props = {
  overview: ReferralOverview | null;
  loading?: boolean;
  /** Called with the refreshed totals after a successful invite. */
  onInvited?: () => void;
};

export function ReferralProgramCard({
  overview,
  loading = false,
  onInvited,
}: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);

  const reward = overview?.rewardAmount ?? 500;

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const result = await inviteReferral({
        email: trimmed,
        ...(name.trim() ? { name: name.trim() } : {}),
      });

      // Say what actually happened: the referral always counts, but the email
      // only goes out when a mail provider is configured.
      if (result.emailSent) {
        toast.success(`Invitation emailed to ${trimmed}.`);
      } else {
        toast.info(
          `Referral saved for ${trimmed}, but we could not email the invitation. Share your link instead.`,
        );
      }
      setEmail("");
      setName("");
      setFormOpen(false);
      onInvited?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not record that referral",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (!overview?.referralCode) return;
    try {
      await navigator.clipboard.writeText(
        buildReferralSignupUrl(overview.referralCode),
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section aria-labelledby="refer-title">
      <h2 id="refer-title">{formatReferralCurrency(reward)} for every friend who goes solar</h2>
      <p>The credit is yours once they pay their deposit.{overview?.referralCode ? <> Your code is <b>{overview.referralCode}</b>.</> : null}</p>
      <dl className="mp-nums">
        <div><dt>Invited</dt><dd>{loading ? "—" : (overview?.sent ?? 0)}</dd></div>
        <div><dt>Went solar</dt><dd>{loading ? "—" : (overview?.converted ?? 0)}</dd></div>
        <div><dt>Earned</dt><dd>{loading ? "—" : formatReferralCurrency(overview?.earned ?? 0)}</dd></div>
      </dl>
      {formOpen ? (
        <form onSubmit={(e) => void handleInvite(e)}>
          <input type="email" required aria-label="Friend's email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="friend@example.com" disabled={submitting} data-clarity-mask="true" />
          <input type="text" aria-label="Friend's name (optional)" value={name} onChange={(event) => setName(event.target.value)} placeholder="Their name (optional)" maxLength={120} disabled={submitting} data-clarity-mask="true" />
          <div className="mp-row">
            <button type="submit" disabled={submitting || !email.trim()} className="md-btn navy">{submitting ? "Sending…" : "Send invite"}</button>
            <button type="button" onClick={() => setFormOpen(false)} disabled={submitting} className="mp-soc">Cancel</button>
          </div>
        </form>
      ) : (
        <div className="mp-row">
          <button type="button" onClick={() => setFormOpen(true)} disabled={loading || !overview} className="md-btn navy">Invite a friend</button>
          <button type="button" onClick={() => void copyLink()} disabled={loading || !overview?.referralCode} className="mp-soc">{copied ? "Copied" : "Copy invite link"}</button>
        </div>
      )}
    </section>
  );
}
