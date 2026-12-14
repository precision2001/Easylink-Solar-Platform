/** Where a person signs in to lodge paperwork by hand. Links only; nothing is submitted for them. */
export const NSW_CER_PORTAL = {
  url: "https://installerportal.energy.nsw.gov.au/cer",
  label: "Sign in to the NSW CER Installer Portal",
  help: "https://www.energy.nsw.gov.au/installer-portal",
};

/** True when an Australian address is in NSW (state abbreviation or full name). */
export function isNswAddress(address: string | null | undefined): boolean {
  if (!address) return false;
  return /\bNSW\b|\bNew South Wales\b/i.test(address);
}
