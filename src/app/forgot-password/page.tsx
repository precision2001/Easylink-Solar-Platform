import type { Metadata } from "next";
import { Suspense } from "react";
import { PortalAuthFrame } from "@/components/auth/PortalAuthFrame";
import { ForgotPasswordForm } from "@/components/pages/forgot-password/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password | EasyLink Solar",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <>
      <Suspense fallback={null}>
        <PortalAuthFrame>
          <ForgotPasswordForm />
        </PortalAuthFrame>
      </Suspense>
    </>
  );
}
