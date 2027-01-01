"use client";

import { PortalPageHeader } from "@/components/customer/portal/CustomerPortalShell";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  buildShareUrl,
  createShareLink,
  fetchReferralOverview,
  type ReferralOverview,
} from "@/lib/customers/referrals";
import { CustomerBookingCard } from "@/components/booking/CustomerBookingCard";
import { CustomerQuotesSection } from "@/components/customer/design/CustomerQuotesSection";
import { DesignComparisonTable } from "@/components/customer/design/DesignComparisonTable";
import { PowerPath } from "@/components/customer/design/PowerPath";
import { Panel } from "@/components/customer/portal/PortalParts";
import { ReferralProgramCard } from "@/components/customer/design/ReferralProgramCard";
import { ShareJourneyCard } from "@/components/customer/design/ShareJourneyCard";
import {
  buildComparisonTable,
  pickPrimaryDesign,
} from "@/lib/customers/customer-design-view";
import {
  fetchCustomerDesigns,
  isCustomerEditableDesign,
  type CustomerDesign,
} from "@/lib/customers/designs";
import "./design-page.css";

type Props = {
  /**
   * Server-primed data from the page's Server Component. `null` means the
   * server couldn't fetch it (most commonly: the access-token cookie had
   * expired before the browser got a chance to refresh it) — distinct from
   * an empty array, which is a legitimate "no designs yet" result worth
   * trusting as-is. `null` triggers exactly the client-side fetch this page
   * always used to do unconditionally, so the worst case is unchanged from
   * before; the common case skips it entirely.
   */
  initialDesigns: CustomerDesign[] | null;
  initialReferrals: ReferralOverview | null;
};

export function CustomerDesignPageClient({
  initialDesigns,
  initialReferrals,
}: Props) {
  const [designs, setDesigns] = useState<CustomerDesign[]>(
    initialDesigns ?? [],
  );
  const [loading, setLoading] = useState(initialDesigns === null);
  const [error, setError] = useState<string | null>(null);
  const designsPrimedByServer = useRef(initialDesigns !== null);

  useEffect(() => {
    if (designsPrimedByServer.current) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchCustomerDesigns({ limit: 20 });
        if (!cancelled) setDesigns(data);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load designs");
          setDesigns([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const primaryDesign = useMemo(() => pickPrimaryDesign(designs), [designs]);

  const canEdit = primaryDesign ? isCustomerEditableDesign(primaryDesign) : false;

  const [pdfBusy, setPdfBusy] = useState(false);

  /**
   * Rebuilds the same proposal PDF the design builder produces, from the stored
   * design — one generator, so the two documents cannot drift.
   */
  async function handleDownloadPdf() {
    if (!primaryDesign || pdfBusy) return;
    setPdfBusy(true);
    try {
      // Loaded on demand: the generator pulls in jsPDF (~380 KB), which is
      // dead weight for every visitor who never presses these two buttons.
      const { downloadDesignProposalPdf } = await import(
        "@/lib/customers/design-pdf"
      );
      await downloadDesignProposalPdf(primaryDesign);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not generate your PDF",
      );
    } finally {
      setPdfBusy(false);
    }
  }

  async function handleViewPdf() {
    if (!primaryDesign || pdfBusy) return;
    // Opened before the await so the click gesture is still active; a popup
    // opened afterwards gets blocked.
    const viewer = window.open("", "_blank", "noopener,noreferrer");
    setPdfBusy(true);
    try {
      const { viewDesignProposalPdf } = await import(
        "@/lib/customers/design-pdf"
      );
      await viewDesignProposalPdf(primaryDesign, viewer);
    } catch (err) {
      viewer?.close();
      toast.error(
        err instanceof Error ? err.message : "Could not open your PDF",
      );
    } finally {
      setPdfBusy(false);
    }
  }

  const comparison = useMemo(
    () =>
      designs.length
        ? buildComparisonTable(
            [...designs].sort(
              (a, b) =>
                new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
            ),
            primaryDesign?.id ?? null,
          )
        : { columns: [], rows: [] },
    [designs, primaryDesign?.id],
  );

  // Referral totals and the share link are both real now. The share token is
  // minted on demand for the design on screen, so nothing is publicly reachable
  // until the customer opens this page.
  const [referrals, setReferrals] = useState<ReferralOverview | null>(
    initialReferrals,
  );
  const [referralsLoading, setReferralsLoading] = useState(
    initialReferrals === null,
  );
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareLoading, setShareLoading] = useState(false);
  const referralsPrimedByServer = useRef(initialReferrals !== null);

  const loadReferrals = useCallback(async () => {
    try {
      setReferrals(await fetchReferralOverview());
    } catch {
      // Non-fatal: the card renders its empty state.
      setReferrals(null);
    } finally {
      setReferralsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (referralsPrimedByServer.current) return;
    void loadReferrals();
  }, [loadReferrals]);

  const primaryDesignId = primaryDesign?.id;
  useEffect(() => {
    if (!primaryDesignId) {
      setShareUrl(null);
      return;
    }

    let cancelled = false;
    setShareLoading(true);

    createShareLink(primaryDesignId)
      .then((link) => {
        if (!cancelled) setShareUrl(buildShareUrl(link));
      })
      .catch(() => {
        if (!cancelled) setShareUrl(null);
      })
      .finally(() => {
        if (!cancelled) setShareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [primaryDesignId]);

  return (
    <div className="flex flex-col">

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-4 md:gap-5 md:px-5">
        <PortalPageHeader title="My design" intro="Your quotes, your system and what it saves you." />
        {loading ? (
          <div className="rounded-[20px] bg-white p-8 text-center text-[16px] text-[#475569]">
            Loading your designs…
          </div>
        ) : error ? (
          <div className="rounded-[20px] bg-white p-8 text-center text-[16px] font-semibold text-[#A31515]">
            {error}
          </div>
        ) : !primaryDesign ? (
          <div className="rounded-[20px] bg-white p-8 text-center text-[16px] text-[#475569]">
            No solar designs yet. Your installer will add designs here once they are
            ready.
          </div>
        ) : (
          <>
            <PowerPath
              design={primaryDesign} canEdit={canEdit} pdfBusy={pdfBusy}
              onViewPdf={() => void handleViewPdf()} onDownloadPdf={() => void handleDownloadPdf()}
            />

            {primaryDesign.customerNotes ? (
              <Panel title="Your notes for the installer">
                <p className="m-0 whitespace-pre-wrap text-[15.5px] leading-[1.55] text-[#334155]">{primaryDesign.customerNotes}</p>
              </Panel>
            ) : null}

          </>
        )}

        <CustomerQuotesSection hasDesign={Boolean(primaryDesign)} />
        <CustomerBookingCard variant="row" />
        <div className="mp">
          <ShareJourneyCard shareUrl={shareUrl} loading={shareLoading} />
          <ReferralProgramCard
            overview={referrals}
            loading={referralsLoading}
            onInvited={() => void loadReferrals()}
          />
        </div>

        {designs.length > 1 ? (
          <DesignComparisonTable
            designs={comparison.columns}
            rows={comparison.rows}
          />
        ) : null}
      </main>
    </div>
  );
}
