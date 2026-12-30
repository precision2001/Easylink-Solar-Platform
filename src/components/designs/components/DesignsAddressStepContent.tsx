"use client";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import Image from "next/image";
import { forwardRef, useImperativeHandle, useState } from "react";
import { DESIGNS_REGISTER_STEP } from "@/utils/constant";
import { useAppSelector } from "@/lib/store/hooks";

type RegisterFormState = {
  name: string;
  email: string;
  phone: string;
  /** Unticked by default: marketing reminders need opt-in under the Spam Act. */
  marketingConsent: boolean;
};

export type DesignsRegisterStepValue = RegisterFormState;

export type DesignsRegisterStepHandle = {
  getValues: () => DesignsRegisterStepValue;
};

/**
 * Figma 3:4109 — intro panel + contact form for the Register step.
 */
export const DesignsRegisterStepContent = forwardRef<
  DesignsRegisterStepHandle,
  {
    /**
     * Set when editing a saved design. Comes from the URL rather than auth
     * state so the server and client agree — a Redux-derived flag would change
     * between the server HTML and the first client render and break hydration.
     */
    lockEmail?: boolean;
    /** Picture of the chosen site, when the 3D scene isn't behind this step. */
    siteImage?: string;
  }
>(function DesignsRegisterStepContent({ lockEmail = false, siteImage }, ref) {
  const defaults = DESIGNS_REGISTER_STEP.defaultValues;
  // Seed from the store so an existing design shows its customer details.
  // A brand-new design starts genuinely empty — `defaults` below are shown
  // as placeholder hint text only, never as real pre-filled values.
  const stored = useAppSelector((s) => s.designProposal.customer);
  const [name, setName] = useState<string>(stored.name || "");
  const [email, setEmail] = useState<string>(stored.email || "");
  const [phone, setPhone] = useState<string>(stored.phoneNumber || "");
  const [marketingConsent, setMarketingConsent] = useState<boolean>(
    stored.marketingConsent === true,
  );

  useImperativeHandle(ref, () => ({
    getValues: () => ({ name, email, phone, marketingConsent }),
  }));

  return (
    <div className="pointer-events-none relative z-10 mx-auto grid w-full max-w-[1446px] grid-cols-1 items-center gap-6 px-4 py-3 [@media(max-height:660px)]:py-1 max-lg:gap-3 sm:px-8 lg:grid-cols-[1fr_minmax(0,56%)] lg:px-[81px] xl:grid-cols-[1fr_minmax(0,680px)]">
      <div className={siteImage ? "hidden lg:block" : "hidden h-[14vh] min-h-[84px] sm:block lg:h-auto lg:min-h-0"}>
        {siteImage ? <Image src={siteImage} alt="" width={1067} height={764} unoptimized className="h-auto max-h-[60vh] w-full object-contain" /> : null}
      </div>
      <div className="dz-panel dz-form dz-rise pointer-events-auto w-full">
        <h2 className="dz-title text-[20px] sm:text-[clamp(22px,2.1vw,32px)]">Where should we send your design?</h2>
        <p className="dz-note dz-form-note font-source-sans">
          {DESIGNS_REGISTER_STEP.summaryLines.join(" ")}
        </p>
            <form
              className="dz-form-rows"
              onSubmit={(e) => e.preventDefault()}
            >
              {DESIGNS_REGISTER_STEP.fields.map((field) => {
                // Email is the account login, and the profile API deliberately
                // will not change it — so show it locked rather than accepting
                // an edit we would silently discard.
                const emailLocked = field.id === "email" && lockEmail;

                return (
                  <label key={field.id} className="flex min-w-0 flex-col gap-1">
                    <span className="font-source-sans text-[15px] font-semibold text-white">
                      {field.label}
                    </span>
                    <input
                      type={field.type}
                      value={field.id === "name" ? name : email}
                      placeholder={
                        field.id === "name" ? defaults.name : defaults.email
                      }
                      readOnly={emailLocked}
                      aria-describedby={
                        emailLocked ? "designs-email-locked" : undefined
                      }
                      data-clarity-mask="true"
                      onChange={(event) =>
                        field.id === "name"
                          ? setName(event.target.value)
                          : setEmail(event.target.value)
                      }
                      className={`dz-field ${
                        emailLocked ? "cursor-not-allowed opacity-70" : ""
                      }`}
                    />
                    {emailLocked ? (
                      <span
                        id="designs-email-locked"
                        className="font-inter text-[13px] leading-normal text-white/75"
                      >
                        This is your sign-in email. Contact support to change it.
                      </span>
                    ) : null}
                  </label>
                );
              })}

              <label className="dz-form-wide flex flex-col gap-1">
                <span className="font-source-sans text-[15px] font-semibold text-white">
                  {DESIGNS_REGISTER_STEP.phoneLabel}
                </span>
                <PhoneInput
                  country={DESIGNS_REGISTER_STEP.phoneCountry}
                  value={phone}
                  onChange={(value) => setPhone(value)}
                  countryCodeEditable={false}
                  enableSearch={false}
                  placeholder={DESIGNS_REGISTER_STEP.phonePlaceholder}
                  containerClass="designs-phone-field"
                  inputClass="designs-phone-control"
                  buttonClass="designs-phone-button"
                  dropdownClass="designs-phone-dropdown"
                  specialLabel=""
                  inputProps={{ "data-clarity-mask": "true" }}
                />
              </label>
              <p className="dz-form-wide -mt-1 font-inter text-[13px] leading-[17px] text-white/80">
                We’ll text this number about your quote and installation, such as appointment times and payment links. No marketing. Reply STOP to opt out.
              </p>

              {/* Wording is versioned: change MARKETING_CONSENT_VERSION in
                  lib/designs/capture.ts whenever this text changes. */}
              <label className="dz-form-wide flex items-start gap-3 text-left">
                <input
                  type="checkbox"
                  checked={marketingConsent}
                  onChange={(event) => setMarketingConsent(event.target.checked)}
                  className="mt-px size-5 shrink-0 accent-[#fde047]"
                />
                <span className="font-inter text-[14px] leading-[19px] text-white/85">
                  Send me tips, rebate updates and offers about my design by
                  email and SMS. You can unsubscribe at any time.
                </span>
              </label>

              {/* Privacy Act collection notice (APP 5). Link the full privacy
                  policy here once that page exists. */}
              <p className="dz-form-wide font-inter text-[12.5px] leading-[17px] text-white/75">
                EasyLink Solar uses these details to save your design, email
                you a link to it, and contact you about your quote. We share
                them with the installer who quotes your system and with the
                providers that run our website, email and analytics, some of
                which store data overseas. Prices are estimates until a site
                visit.
              </p>
            </form>
      </div>
    </div>
  );
});
