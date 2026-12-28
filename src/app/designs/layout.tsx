import type { Metadata } from "next";
import { GoogleMapsProvider } from "@/components/providers/GoogleMapsProvider";
import { getBrowserMapsKey } from "@/lib/server/browserMapsKey";

export const metadata: Metadata = {
  title: "Designs | EasyLink Solar",
  description:
    "Design your solar and battery system — maximise savings and end your energy bills.",
};

export default async function DesignsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiKey = await getBrowserMapsKey();
  return <GoogleMapsProvider apiKey={apiKey}>{children}</GoogleMapsProvider>;
}
