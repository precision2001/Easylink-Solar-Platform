"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useAppDispatch, useAppSelector } from "@/lib/store/hooks";
import {
  mergeProposalData,
  resetProposalData,
  selectDesignProposal,
  isBatteryOnly,
} from "@/lib/store/designProposalSlice";
import { loadBuilderCatalogue } from "@/lib/store/builderCatalogueSlice";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  designToProposalPayload,
  fetchCustomDesign,
  fetchDesignById,
} from "@/lib/customers/custom-design";
import { fetchInstallerDesignById } from "@/lib/installers/designs";
import {
  clearDesignDraft,
  loadDesignDraft,
} from "@/lib/designs/draft-persistence";
import { fetchCustomerProfile } from "@/lib/customers/profile";
import { setUser } from "@/lib/store/customerAuthSlice";
import { captureAttribution } from "@/lib/designs/attribution";
import { noteVisitorPostcode } from "@/lib/tracking/postcode";
import { leadPrefillFrom } from "@/lib/designs/leadDesignLink";
import { roofDesignFor } from "@/lib/roof-design/client";
import { useGoogleMaps } from "@/components/providers/GoogleMapsProvider";
import { DesignTopBar } from "../modules/DesignTopBar";
import {
  DesignsRegisterStepContent,
  type DesignsRegisterStepHandle,
} from "./components/DesignsAddressStepContent";
import { DesignsPropertyStepContent } from "./components/DesignsPropertyStepContent";
import { DesignsWelcomeStepContent } from "./components/DesignsWelcomeStepContent";
import { DesignsWorldStage, siteStill, type DesignsWorldMode } from "./components/DesignsWorldStage";
import {
  DesignsLocationStepContent,
  type DesignsLocationStepHandle,
} from "./components/DesignsLocationStepContent";
import { DesignsHeroBackground } from "./components/DesignsHeroBackground";
import { DesignsHeroFooter } from "./components/DesignsHeroFooter";
import {
  DesignsSolarPanelStepContent,
  type DesignsSolarPanelStepHandle,
} from "./components/DesignsSolarPanelStepContent";
import { existingSystemProblem } from "./components/DesignsExistingSystemPanel";
import { resolveSystemKw } from "@/lib/designs/energySimulation";
import {
  DesignsEnergyStepContent,
  type DesignsEnergyStepHandle,
} from "./components/DesignsEnergyStepContent";
import {
  DesignsItemsStepContent,
  type DesignsItemsStepHandle,
} from "./components/DesignsItemsStepContent";
import {
  DesignsProposalStepContent,
  type DesignsProposalStepHandle,
} from "./components/DesignsProposalStepContent";
import { DESIGNS_PROPERTY_TYPES, type DesignsPropertyType } from "@/utils/constant";
import "./components/designs-theme.css";

type DesignsScreen = "start" | "second" | "register" | "address" | "solarPanel" | "energy" | "items" | "proposal";

const STEP_ORDER: DesignsScreen[] = ["start", "second", "register", "address", "solarPanel", "energy", "items", "proposal"];
const STEP_NAMES = ["Welcome", "Type", "Your details", "Address", "Roof", "Energy", "Equipment", "Proposal"];
const WORLD_MODES: Partial<Record<DesignsScreen, DesignsWorldMode>> = { start: "tour", second: "pick", register: "focus" };
/** Titles in the top bar for the working steps, which need their whole height. */
const STEP_TITLES: Partial<Record<DesignsScreen, string>> = {
  address: "Where is your property?",
  solarPanel: "Your roof",
  energy: "Your path to $0 grid bills",
  items: "Your equipment",
  proposal: "Your solar proposal",
};
/** Too short for the 3D scene and its names (a phone on its side): pictures instead. */
const MIN_3D_HEIGHT = 560;

const propertyIdOf = (label?: string): DesignsPropertyType["id"] =>
  DESIGNS_PROPERTY_TYPES.find((type) => type.label.toLowerCase() === label?.toLowerCase())?.id ?? "residential";

type DesignsHeroSectionProps = {
  showNext?: boolean;
};

/**
 * Designs flow hero — dual cards + tagline + progress (optional Next).
 * Step UIs keep local state; Redux merges on Next via step refs.
 */
export function DesignsHeroSection({
  showNext = true,
}: DesignsHeroSectionProps) {
  const dispatch = useAppDispatch();
  const proposal = useAppSelector(selectDesignProposal);
  const chosenAddress = proposal.customer.address;
  useEffect(() => {
    if (chosenAddress) noteVisitorPostcode(chosenAddress);
  }, [chosenAddress]);
  const customerUser = useAppSelector((s) => s.customerAuth.user);
  const searchParams = useSearchParams();
  const editingDesignId = searchParams.get("designId");
  /**
   * Set when an installer opens the Designer for a customer they've already
   * registered (see InstallerHomeSolarDesignCard) — the contact-details step
   * would just be re-asking for name/email/phone the installer already has
   * on file, so it's skipped and pre-filled from these params instead.
   */
  const installerCustomerId = searchParams.get("customerId");
  /**
   * Set when staff press Solar Design on a lead (Operations portal → Quotes &
   * Leads). The lead's details and address are filled in from the link, so
   * the intro, property, contact and address screens are skipped and the
   * flow opens on the roof.
   */
  const leadPrefill = useMemo(() => leadPrefillFrom(searchParams), [searchParams]);
  /** Contact details already on file: the contact step is skipped. */
  const skipRegister = Boolean(installerCustomerId || leadPrefill);

  // A draft snapshot left by the Proposal step right before a signed-out
  // visitor got bounced to sign-in/sign-up — that's this same visitor coming
  // back, not a new one. Read synchronously (once, on mount) so the screen
  // this page opens on can account for it below without a flash of the
  // marketing intro before flipping over to the Proposal step.
  const [initialDraft] = useState(() =>
    !editingDesignId && !installerCustomerId && !leadPrefill ? loadDesignDraft() : null,
  );

  // The store is a live singleton for the whole tab, not reset on client-side
  // navigation — so a customer's contact details entered on a previous visit
  // to this page (e.g. an installer's prefill for a different customer, or a
  // customer's own in-progress draft) would otherwise leak into a fresh visit
  // that has no `designId`/`customerId` context of its own. Runs once, before
  // the hydration/prefill effects below, so it never clobbers what they set.
  //
  // `initialDraft` is the one exception: restored instead of wiped, then
  // cleared so it can't leak into a later, unrelated visit.
  // Which ad, referral or partner link brought this visitor, sent with the
  // saved design so the lead carries its source.
  useEffect(() => {
    captureAttribution();
  }, []);

  const freshVisitResetRef = useRef(false);
  useEffect(() => {
    if (freshVisitResetRef.current) return;
    freshVisitResetRef.current = true;
    if (!editingDesignId && !installerCustomerId) {
      if (initialDraft && !leadPrefill) {
        dispatch(mergeProposalData(initialDraft));
        clearDesignDraft();
      } else {
        dispatch(resetProposalData());
      }
    }
  }, [dispatch, editingDesignId, initialDraft, installerCustomerId, leadPrefill]);

  /**
   * Load the design being edited.
   *
   * `?designId=` is set when the customer arrives from their design page, so
   * the builder edits exactly the design shown there — which may be a
   * materialised package, not only their custom one. Without it we fall back to
   * their custom design. Runs once per visit; failures are silent because the
   * builder must still work for anonymous lead-gen visitors.
   */
  const hydratedRef = useRef(false);
  // The step components seed their local state from the store on mount, so they
  // must not mount until hydration has landed — otherwise they capture the
  // blank defaults and the customer sees empty placeholders.
  //
  // Gated on the URL param, not on `customerUser`: auth is restored in a
  // layout effect, so the user is still null during the first render and a
  // user-based gate would open before the design had loaded.
  const [hydrating, setHydrating] = useState(Boolean(editingDesignId));

  // Deliberately no cancellation flag. This effect re-runs when auth arrives,
  // and `hydratedRef` makes that second run a no-op — so a per-run flag would
  // let the first run's cleanup cancel the only in-flight request and leave
  // `hydrating` stuck on forever. Settling unconditionally is safe: a setState
  // after unmount is a no-op in React 18+, and the store is global.
  useEffect(() => {
    if (hydratedRef.current) return;
    // Editing is driven by the URL; the custom-design fallback needs the user.
    if (!editingDesignId && !customerUser) return;
    hydratedRef.current = true;

    // An installer opening a customer's design has no customer auth cookies
    // at all — the customer-scoped fetch/profile calls below would just
    // 401. Load it through the installer-authenticated endpoint instead.
    if (editingDesignId && installerCustomerId) {
      void fetchInstallerDesignById(editingDesignId)
        .then((design) => {
          if (!design) return;
          const payload = designToProposalPayload(design);
          if (payload) dispatch(mergeProposalData(payload));
        })
        .catch(() => {
          // Non-fatal: fall back to the default proposal state.
        })
        .finally(() => setHydrating(false));
      return;
    }

    // Redux auth lives in sessionStorage, so a fresh tab or a direct link to
    // this page has no user even though the cookie still authenticates. Recover
    // it, or anything gated on being signed in — the save button, writing
    // contact changes back to the account — silently disappears.
    if (editingDesignId && !customerUser) {
      void fetchCustomerProfile().then((profile) => {
        if (profile) dispatch(setUser(profile));
      });
    }

    const load = editingDesignId
      ? fetchDesignById(editingDesignId)
      : fetchCustomDesign();

    void load
      .then((design) => {
        if (!design) return;
        const payload = designToProposalPayload(design);
        if (payload) dispatch(mergeProposalData(payload));
      })
      .catch(() => {
        // Non-fatal: fall back to the default proposal state.
      })
      .finally(() => setHydrating(false));
  }, [customerUser, dispatch, editingDesignId, installerCustomerId]);

  // Pre-fills the contact details an installer already collected when
  // registering this customer, so the (skipped) register step's data is
  // correct even though its own form never renders. Runs once per visit —
  // same reasoning as the editingDesignId hydration above.
  const installerPrefillRef = useRef(false);
  useEffect(() => {
    if (installerPrefillRef.current || !installerCustomerId) return;
    installerPrefillRef.current = true;

    const firstName = searchParams.get("firstName") ?? "";
    const lastName = searchParams.get("lastName") ?? "";
    const name = `${firstName} ${lastName}`.trim();
    const email = searchParams.get("email") ?? "";
    const phone = searchParams.get("phone") ?? "";
    const address = searchParams.get("address") ?? "";

    dispatch(
      mergeProposalData({
        customer: {
          ...(name ? { name } : {}),
          ...(email ? { email } : {}),
          ...(phone ? { phoneNumber: phone } : {}),
          ...(address ? { address } : {}),
        },
      }),
    );
  }, [dispatch, installerCustomerId, searchParams]);

  // A lead's details, filled in once (after the fresh-visit reset above).
  const leadPrefillRef = useRef(false);
  useEffect(() => {
    if (leadPrefillRef.current || !leadPrefill) return;
    leadPrefillRef.current = true;
    dispatch(
      mergeProposalData({
        customer: {
          ...(leadPrefill.name ? { name: leadPrefill.name } : {}),
          ...(leadPrefill.email ? { email: leadPrefill.email } : {}),
          ...(leadPrefill.phone ? { phoneNumber: leadPrefill.phone } : {}),
          ...(leadPrefill.address ? { address: leadPrefill.address } : {}),
          property: "Residential",
          ...(leadPrefill.pin ? { mapLat: leadPrefill.pin.lat, mapLng: leadPrefill.pin.lng } : {}),
        },
      }),
    );
    if (leadPrefill.pin) roofDesignFor(leadPrefill.pin).catch(() => {});
  }, [dispatch, leadPrefill]);

  const pinnedProductIds = useMemo(
    () =>
      Object.values(proposal.equipment.items).flatMap((entries) =>
        entries.map((item) => item.productId),
      ),
    [proposal.equipment.items],
  );

  const pinnedProductIdsKey = pinnedProductIds.join(",");

  useEffect(() => {
    void dispatch(loadBuilderCatalogue(pinnedProductIds));
  }, [dispatch, pinnedProductIdsKey]);

  const [activeScreen, setActiveScreen] = useState<DesignsScreen>(
    // Update mode opens on the first data step: the marketing intro has nothing
    // to show someone who is here to change an existing design. A restored
    // draft resumes right where Finish was clicked from.
    leadPrefill
      ? leadPrefill.address
        ? "solarPanel"
        : "address"
      : initialDraft
        ? "proposal"
        : editingDesignId
          ? "register"
          : "start",
  );
  // The kind of installation. Kept here because the 3D scene and the pictures on
  // later steps show it. Follows the design being edited until the visitor picks.
  const [pickedPropertyId, setPropertyId] = useState<DesignsPropertyType["id"] | null>(null);
  const propertyId = pickedPropertyId ?? propertyIdOf(proposal.customer.property);
  const property = DESIGNS_PROPERTY_TYPES.find((type) => type.id === propertyId) ?? DESIGNS_PROPERTY_TYPES[0];

  // Off for the server's HTML; switched on in the browser once we know the screen fits it.
  const [show3d, setShow3d] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the window's size is only known here
    if (window.innerHeight >= MIN_3D_HEIGHT) setShow3d(true);
  }, []);
  const worldMode = show3d ? WORLD_MODES[activeScreen] : undefined;

  const stepTitle = STEP_TITLES[activeScreen];
  const stepHeading = stepTitle
    ? {
        title: stepTitle,
        subtitle: [property.label, activeScreen === "address" ? "" : proposal.customer.address].filter(Boolean).join(" · "),
        imageSrc: siteStill(propertyId, "day"),
      }
    : undefined;

  // A lead without a stored pin: find the address on the map (same rooftop
  // lookup as the address screen) before the roof screen opens.
  const { isLoaded: mapsLoaded, loadError: mapsError } = useGoogleMaps();
  const [leadLocating, setLeadLocating] = useState(
    () => Boolean(leadPrefill?.address && !leadPrefill.pin),
  );
  const leadLocateRef = useRef(false);
  useEffect(() => {
    if (!leadLocating || leadLocateRef.current || !leadPrefill) return;
    const giveUp = () => {
      setLeadLocating(false);
      setActiveScreen("address");
      toast.info("Address not found – please check the street name and pick it from the suggestions.");
    };
    if (mapsError) {
      leadLocateRef.current = true;
      giveUp();
      return;
    }
    if (!mapsLoaded) return;
    leadLocateRef.current = true;
    new google.maps.Geocoder().geocode(
      { address: leadPrefill.address, componentRestrictions: { country: "AU" } },
      (results, status) => {
        // Only the property itself: a street Google can't find comes back as
        // the suburb's centre (8 Calgary St → "Roseville Chase NSW 2069",
        // 23 Nov 2026), which would design someone else's roof.
        const property = (r: google.maps.GeocoderResult) =>
          r.types.some((t) => t === "street_address" || t === "premise" || t === "subpremise");
        const found = status === google.maps.GeocoderStatus.OK ? (results ?? []).filter(property) : [];
        const hit = found.find((r) => r.geometry?.location_type === "ROOFTOP") ?? found[0];
        if (!hit) return giveUp();
        const pin = { lat: hit.geometry.location.lat(), lng: hit.geometry.location.lng() };
        const bounds = hit.geometry.location_type === "ROOFTOP" ? hit.geometry.bounds : undefined;
        dispatch(
          mergeProposalData({
            customer: {
              address: hit.formatted_address || leadPrefill.address,
              mapLat: pin.lat,
              mapLng: pin.lng,
              ...(bounds
                ? {
                    mapParcelBoundsSw: { lat: bounds.getSouthWest().lat(), lng: bounds.getSouthWest().lng() },
                    mapParcelBoundsNe: { lat: bounds.getNorthEast().lat(), lng: bounds.getNorthEast().lng() },
                  }
                : {}),
            },
          }),
        );
        roofDesignFor(pin).catch(() => {});
        setLeadLocating(false);
      },
    );
  }, [dispatch, leadLocating, leadPrefill, mapsError, mapsLoaded]);

  const registerStepRef = useRef<DesignsRegisterStepHandle>(null);
  const locationStepRef = useRef<DesignsLocationStepHandle>(null);
  const solarStepRef = useRef<DesignsSolarPanelStepHandle>(null);
  const energyStepRef = useRef<DesignsEnergyStepHandle>(null);
  const itemsStepRef = useRef<DesignsItemsStepHandle>(null);
  const proposalStepRef = useRef<DesignsProposalStepHandle>(null);
  const [finishing, setFinishing] = useState(false);

  const onNext = () => {
    // Last step: Finish persists the design instead of advancing further —
    // this replaces what used to be a separate "Save changes" button on the
    // Proposal step itself, which just duplicated what Finish should do.
    if (activeScreen === "proposal") {
      proposalStepRef.current?.save();
      return;
    }
    if (activeScreen === "register") {
      const register = registerStepRef.current?.getValues();
      const name = register?.name.trim() ?? "";
      const email = register?.email.trim() ?? "";
      const phoneDigits = (register?.phone ?? "").replace(/\D/g, "");
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!name || !email || !emailPattern.test(email) || phoneDigits.length < 8) {
        toast.error(
          "Please fill in your name, a valid email, and phone number to continue.",
        );
        return;
      }

      dispatch(
        mergeProposalData({
          customer: {
            name,
            email,
            phoneNumber: register?.phone ?? "",
            marketingConsent: register?.marketingConsent === true,
          },
        }),
      );
    }
    if (activeScreen === "second") {
      dispatch(mergeProposalData({ customer: { property: property.label } }));
    }
    if (activeScreen === "address") {
      // The solar step needs a real address with map coordinates.
      if (locationStepRef.current && !locationStepRef.current.validate()) {
        return;
      }
      const loc = locationStepRef.current?.getValues();
      if (loc) {
        const pin: Partial<{
          mapLat: number;
          mapLng: number;
          mapParcelBoundsSw: { lat: number; lng: number };
          mapParcelBoundsNe: { lat: number; lng: number };
        }> = {
          ...(loc.location != null
            ? { mapLat: loc.location.lat, mapLng: loc.location.lng }
            : {}),
          ...(loc.parcelBounds != null
            ? {
                mapParcelBoundsSw: loc.parcelBounds.sw,
                mapParcelBoundsNe: loc.parcelBounds.ne,
              }
            : {}),
        };
        dispatch(
          mergeProposalData({
            customer: {
              address: loc.address,
              ...pin,
            },
          }),
        );
      }
    }
    if (activeScreen === "solarPanel") {
      // Battery for existing solar: the existing array has to be known first.
      const existingProblem = existingSystemProblem(proposal.existingSystem);
      if (existingProblem) {
        toast.error(existingProblem);
        return;
      }
      const m = solarStepRef.current?.getMetrics();
      // No panels yet (the roof finder hasn't placed them, or the count is 0):
      // moving on would show $0 everywhere on the Energy step (2 Dec 2026).
      if (m && !isBatteryOnly(proposal.existingSystem) && !(resolveSystemKw(m.systemSize, m.totalPanels) > 0)) {
        toast.error(
          "No panels on the roof yet. Wait for the panels to appear on the map (or enter the number of panels), then press Next. Already have solar and only want a battery? Tick Existing system.",
        );
        return;
      }
      solarStepRef.current?.persistDesignToStore();
      if (m) {
        dispatch(
          mergeProposalData({
            summary: {
              systemSize: m.systemSize,
              totalPanels: m.totalPanels,
            },
            equipment: {
              numberOfPanels: m.numberOfPanels,
              co2Offset: m.co2Offset,
            },
          }),
        );
      }
    }
    if (activeScreen === "energy") {
      const e = energyStepRef.current?.getValues();
      if (e) {
        dispatch(
          mergeProposalData({
            summary: {
              yearlySavings: e.yearlySavings,
              payback: e.payback,
            },
            pricing: {
              currentBill: e.currentBill,
              monthlySavings: e.monthlySavings,
              newBill: e.newBill,
              billPeriod: e.billPeriod,
            },
          }),
        );
      }
    }
    if (activeScreen === "items") {
      const itemsValues = itemsStepRef.current?.getValues();
      if (itemsValues) {
        const firstSolarPanel = itemsValues.items.solarPanel[0];
        const firstInverter = itemsValues.items.inverter[0];
        const firstBattery = itemsValues.items.battery[0];

        dispatch(
          mergeProposalData({
            equipment: {
              // The singular fields describe only the first item of their
              // category — kept for readers (PDF, summary rows) that only
              // need one representative product. `items` below is the real
              // source of truth for everything selected.
              solarPanelName:
                firstSolarPanel?.name || proposal.equipment.solarPanelName,
              solarPanelWatts:
                firstSolarPanel?.ratingLabel || proposal.equipment.solarPanelWatts,
              inverterName: firstInverter?.name || proposal.equipment.inverterName,
              inverterWatts:
                firstInverter?.ratingLabel || proposal.equipment.inverterWatts,
              batteryName: firstBattery?.name || proposal.equipment.batteryName,
              batteryWatts:
                firstBattery?.ratingLabel || proposal.equipment.batteryWatts,
              // Carried so the save can write real DesignProduct rows; the
              // display strings above cannot identify a catalogue product.
              solarPanelProductId: firstSolarPanel?.productId,
              batteryProductId: firstBattery?.productId,
              inverterProductId: firstInverter?.productId,
              items: itemsValues.items,
            },
          }),
        );
      }
    }

    setActiveScreen((prev) => {
      if (prev === "start") return "second";
      // An installer already has this customer's contact details on file —
      // skip straight past the step that would just re-collect them.
      if (prev === "second") return skipRegister ? "address" : "register";
      if (prev === "register") return "address";
      if (prev === "address") return "solarPanel";
      if (prev === "solarPanel") return "energy";
      if (prev === "energy") return "items";
      if (prev === "items") return "proposal";
      return prev;
    });
  };

  const onBack = () => {
    setActiveScreen((prev) => {
      // The contact step is skipped both ways when the details are already on file.
      if (prev === "address" && skipRegister) return "second";
      return STEP_ORDER[Math.max(0, STEP_ORDER.indexOf(prev) - 1)];
    });
  };

  return (
    // Phones and tablets: the proposal grows and the page scrolls (12 Nov 2026:
    // its cards were squeezed into one screen); desktop keeps it on one screen.
    <section
      className={`relative flex flex-col overflow-x-hidden ${
        activeScreen === "proposal" ? "min-h-[100dvh] lg:h-screen lg:overflow-hidden" : "h-screen overflow-hidden"
      }`}
    >
      <DesignsHeroBackground />
      {worldMode ? (
        <DesignsWorldStage
          mode={worldMode}
          selectedId={propertyId}
          onSelect={setPropertyId}
          onUnavailable={() => setShow3d(false)}
        />
      ) : null}
      <DesignTopBar
        className="relative z-20" // above the 3D canvas, which fills this section
        center={stepHeading}
      />

      {/*
        Two modes: anonymous visitors from the landing page create a new design,
        while a customer arriving from their design page updates that one.
      */}
      {/*
        Keyed off the URL only. Branching on `customerUser` here caused a
        hydration mismatch: auth is restored in a layout effect, so it is null in
        the server HTML and set on the client.
      */}
      {editingDesignId ? (
        <div className="relative z-10 mx-auto w-full max-w-[1446px] px-4 pt-3 sm:px-8 lg:px-[81px]">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border-[1.5px] border-solid border-design-accent-cyan bg-[rgba(255,255,255,0.08)] px-4 py-2.5">
            <p className="font-source-sans text-[14px] leading-[21px] text-white/80">
              Editing your saved design. Your details and equipment are filled in
              below — finish the steps and save to update it.
            </p>
            <Link
              href={
                installerCustomerId
                  ? "/installers/dashboard/home"
                  : "/customers/design"
              }
              className="font-source-sans text-[13px] font-medium uppercase tracking-[0.5px] text-white underline"
            >
              Cancel
            </Link>
          </div>
        </div>
      ) : leadPrefill ? (
        <div className="relative z-10 mx-auto w-full max-w-[1446px] px-4 pt-3 sm:px-8 lg:px-[81px]">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-[14px] px-4 py-2.5 ${
              activeScreen === "proposal"
                ? "bg-[linear-gradient(90deg,#FDE047_0%,#FACC15_60%,#F5B50A_100%)] shadow-[0_4px_20px_rgba(250,204,21,0.25)]"
                : "border-[1.5px] border-solid border-design-accent-cyan bg-[rgba(255,255,255,0.08)]"
            }`}
          >
            <p className={`font-source-sans text-[14px] leading-[21px] ${activeScreen === "proposal" ? "text-[#1F2937]" : "text-white/80"}`}>
              Designing for {leadPrefill.name || "this lead"}
              {leadPrefill.address ? ` · ${leadPrefill.address}` : ""}. Their
              details are filled in; Back changes the address or property type.
            </p>
            <Link
              href="/master/quotes-leads"
              className={`font-source-sans text-[13px] font-medium uppercase tracking-[0.5px] underline ${activeScreen === "proposal" ? "text-[#1F2937]" : "text-white"}`}
            >
              Back to leads
            </Link>
          </div>
        </div>
      ) : null}

      {/*
        Safe centring: a step centres while it fits; a taller one starts at the
        top and scrolls, instead of being cut off top and bottom.
      */}
      <div key={activeScreen} /* a new step opens at its top */ className="flex min-h-0 flex-1 items-center-safe overflow-y-auto">
        {hydrating || leadLocating ? (
          <p className="relative z-10 mx-auto px-4 font-source-sans text-[16px] text-white/80">
            {leadLocating ? `Finding ${leadPrefill?.address ?? "the address"}…` : "Loading your design…"}
          </p>
        ) : activeScreen === "start" ? (
          <DesignsWelcomeStepContent onStart={onNext} world={Boolean(worldMode)} />
        ) : activeScreen === "second" ? (
          <DesignsPropertyStepContent selectedId={propertyId} onSelect={setPropertyId} world={Boolean(worldMode)} />
        ) : activeScreen === "register" ? (
          <DesignsRegisterStepContent
            ref={registerStepRef}
            lockEmail={Boolean(editingDesignId)}
            siteImage={worldMode ? undefined : siteStill(propertyId)}
          />
        ) : activeScreen === "address" ? (
          <DesignsLocationStepContent ref={locationStepRef} />
        ) : activeScreen === "solarPanel" ? (
          <DesignsSolarPanelStepContent ref={solarStepRef} />
        ) : activeScreen === "energy" ? (
          <DesignsEnergyStepContent ref={energyStepRef} />
        ) : activeScreen === "items" ? (
          <DesignsItemsStepContent ref={itemsStepRef} />
        ) : activeScreen === "proposal" ? (
          <DesignsProposalStepContent
            ref={proposalStepRef}
            onSavingChange={setFinishing}
          />
        ) : (
          <></>
        )}
      </div>

      <DesignsHeroFooter
        onBack={onBack}
        onNext={onNext}
        showBack={activeScreen !== "start"}
        showNext={showNext}
        steps={STEP_NAMES}
        current={STEP_ORDER.indexOf(activeScreen)}
        finishing={finishing}
        finishLabel={leadPrefill ? "Save design" : undefined}
        centre={
          activeScreen === "proposal"
            ? { label: "Download your proposal", onClick: () => proposalStepRef.current?.openDownload() }
            : null
        }
      />
    </section>
  );
}
