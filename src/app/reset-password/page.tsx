import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalAuthFrame } from "@/components/auth/PortalAuthFrame";
import { ResetPasswordForm } from "@/components/pages/reset-password/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset password | EasyLink Solar",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <>
      <Suspense fallback={null}>
        <PortalAuthFrame>
          <ResetPasswordForm />
        </PortalAuthFrame>
      </Suspense>
    </>
  );
}
