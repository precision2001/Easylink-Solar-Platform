import { getBrowserSettings } from "@/lib/public/browserSettings";

export async function resolveLiveKitServerUrl(apiUrl?: string | null): Promise<string> {
  const { livekitUrl } = await getBrowserSettings();
  if (livekitUrl) return livekitUrl;
  if (apiUrl?.trim()) return apiUrl.trim();
  if (typeof window !== "undefined" && window.location.hostname === "localhost") {
    return "ws://127.0.0.1:7880";
  }
  return "";
}
