import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  // Sign-in only checks that a password was typed. Older accounts may be
  // shorter than the current signup minimum, and rejecting them here would
  // lock those people out. The backend still accepts their password.
  password: z.string().min(1, "Password is required"),
  remember: z.boolean(),
});

export const signUpSchema = z.object({
  firstName: z
    .string()
    .min(1, "First name is required")
    .min(2, "First name must be at least 2 characters"),
  lastName: z
    .string()
    .min(1, "Last name is required")
    .min(2, "Last name must be at least 2 characters"),
  phone: z
    .string()
    .min(1, "Phone number is required")
    .regex(/^\+?[\d\s-]{7,15}$/, "Enter a valid phone number"),
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .min(8, "Password must be at least 8 characters"),
  address: z
    .string()
    .min(1, "Address is required")
    .min(5, "Address must be at least 5 characters"),
  /**
   * Referral code the visitor arrived with, from a shared link's `?ref=`.
   * Optional and never shown as a form field — it rides along so the referrer
   * gets credit. Attribution is best-effort on the backend, so a stale code
   * cannot block a signup.
   */
  referralCode: z.string().trim().min(4).max(32).optional(),
  /**
   * Return context the signup arrived with (the auth page's own `?from=`) —
   * carried into the verification email so clicking it can eventually land
   * the customer back where they started (e.g. easylinkplus.com's pricing
   * page). Never a form field; rides along the same way `referralCode` does.
   */
  from: z.string().trim().max(2048).optional(),
});

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .min(1, "Email is required")
    .email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    // Matches the backend's own minimum (auth.schema.ts `resetPasswordSchema`)
    // — anything shorter is accepted here but rejected by the API.
    password: z
      .string()
      .min(1, "Password is required")
      .min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignInFormData = z.infer<typeof signInSchema>;
export type SignUpFormData = z.infer<typeof signUpSchema>;
export type ForgotPasswordFormData = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
