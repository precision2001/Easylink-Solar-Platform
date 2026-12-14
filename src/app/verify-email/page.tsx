import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalAuthFrame } from "@/components/auth/PortalAuthFrame";
import { VerifyEmailStatus } from "@/components/pages/verify-email/VerifyEmailStatus";

export const metadata: Metadata = {
  title: "Verify email | EasyLink Solar",
  robots: { index: false, follow: false },
};

export default function VerifyEmailPage() {
  return (
    <>
      <Suspense fallback={null}>
        <PortalAuthFrame>
          <VerifyEmailStatus />
        </PortalAuthFrame>
      </Suspense>
    </>
  );
}
