"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "react-toastify";
import { AuthCard } from "@/components/ui/auth/AuthCard";
import { AuthField } from "@/components/ui/auth/AuthField";
import { AuthPrimaryButton } from "@/components/ui/auth/AuthButtons";
import Icon from "@/components/ui/Icons";
import {
  signInSchema,
  type SignInFormData,
} from "@/lib/validations/auth";
import { useAppDispatch } from "@/lib/store/hooks";
import {
  setAdminSession,
  setAdminUser,
  type AdminUser,
} from "@/lib/store/adminAuthSlice";
import { DesignTopBar } from "@/components/modules/DesignTopBar";

export default function AdminAuthPage() {
  const dispatch = useAppDispatch();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignInFormData>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "", remember: false },
  });

  const onSubmit = async (data: SignInFormData) => {
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ ...data, portal: "master" }),
      });

      const result = (await response.json().catch(() => null)) as {
        message?: string;
        user?: AdminUser;
        accessToken?: string;
        fieldErrors?: Partial<Record<keyof SignInFormData, string[]>>;
        portalMismatch?: {
          portal: string;
          role: string;
          suggested: { key: string; label: string; url: string } | null;
        };
      } | null;

      if (!response.ok) {
        if (result?.fieldErrors) {
          for (const [field, messages] of Object.entries(result.fieldErrors)) {
            const firstMessage = messages?.[0];
            if (firstMessage) {
              setError(field as keyof SignInFormData, {
                type: "server",
                message: firstMessage,
              });
            }
          }
        }

        const mismatch = result?.portalMismatch;
        if (mismatch?.suggested) {
          toast.error(
            (result?.message ??
              `Your account cannot sign in via the ${mismatch.portal} login portal.`) +
              ` Click here to go to the ${mismatch.suggested.label} login.`,
            {
              autoClose: 8000,
              onClick: () => {
                window.location.assign(mismatch.suggested!.url);
              },
            },
          );
        } else {
          toast.error(
            result?.message ?? "Unable to sign you in. Please try again.",
          );
        }
        return;
      }

      toast.success(result?.message ?? "Signed in successfully.");

      if (result?.user && typeof result.accessToken === "string") {
        dispatch(
          setAdminSession({
            user: result.user,
            accessToken: result.accessToken,
          }),
        );
      } else if (result?.user) {
        dispatch(setAdminUser(result.user));
      }

      window.location.assign("/master/dashboard");
    } catch {
      toast.error("Unable to reach the login service. Please try again.");
    }
  };

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-void">
      <div className="pointer-events-none fixed inset-0">
        <Image
          src="/images/home/login-background.png"
          alt=""
          fill
          className="object-cover"
          priority
        />
      </div>
      <div className="relative z-20 px-4 pt-4">
        <DesignTopBar />
      </div>

      <div className="relative z-10 flex min-h-[calc(100vh-92px)] flex-col px-5 py-6">
        <AuthCard className="m-auto w-[min(490px,calc(100%-40px))]">
          <div className="flex h-full w-full items-center justify-center px-[32px] py-[20px]">
            <form
              method="post"
              action="/admin/auth"
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="flex w-[579px] max-w-full flex-col gap-[32px]"
            >
              <div className="flex items-center justify-between">
                <div className="flex flex-col gap-[4px] pr-[64px]">
                  <p className="font-source-sans text-[24px] font-bold leading-[36px] tracking-[0.5px] text-auth-title">
                    Welcome Back
                  </p>
                  <p className="font-source-sans text-[14px] font-medium leading-[20px] tracking-[-0.1504px] text-(--color-auth-subtle-70)">
                    Sign in to your distributor account
                  </p>
                </div>
                <div>
                  <Image
                    src="/images/solarDesignLogo.png"
                    alt="Solar Design Logo"
                    width={54}
                    height={54}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-[10px]">
                <AuthField
                  icon={<Icon name="User" />}
                  label="Email"
                  placeholder="Email"
                  autoComplete="username"
                  inputClassName="text-[16px] tracking-[-0.3125px]"
                  error={errors.email?.message}
                  {...register("email")}
                />
                <AuthField
                  icon={<Icon name="Lock" />}
                  label="Password"
                  placeholder="Password"
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  inputClassName="text-[16px] tracking-[-0.3125px]"
                  error={errors.password?.message}
                  right={
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((x) => !x)}
                      className="text-auth-placeholder"
                    >
                      <Icon name="Eye" />
                    </button>
                  }
                  {...register("password")}
                />

                <div className="flex h-[20px] items-center justify-between px-[4px]">
                  <label className="flex items-center gap-[8px]">
                    <input
                      type="checkbox"
                      {...register("remember")}
                      className="size-[16px] accent-auth-outline"
                    />
                    <span className="font-source-sans text-[14px] font-medium leading-[20px] tracking-[-0.1504px] text-(--color-auth-subtle-70)">
                      Remember me
                    </span>
                  </label>
                  <Link
                    href="/forgot-password?role=ADMIN"
                    className="font-source-sans text-[14px] font-medium leading-[20px] tracking-[-0.1504px] text-(--color-auth-subtle-60) underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <AuthPrimaryButton
                  icon={<Icon name="ArrowRight" />}
                  label={isSubmitting ? "Signing in..." : "Sign In"}
                  borderVariant="gradient"
                  type="submit"
                />

                <p className="mt-2 text-center font-source-sans text-[12px] leading-[18px] text-(--color-auth-subtle-60)">
                  Distributor accounts are provisioned by the system owner. Contact
                  your administrator if you need access.
                </p>
              </div>
            </form>
          </div>
        </AuthCard>
      </div>
    </main>
  );
}
