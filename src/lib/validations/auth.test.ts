import { describe, expect, it } from "vitest";
import { signInSchema, signUpSchema } from "@/lib/validations/auth";

const signupBase = {
  firstName: "Sam",
  lastName: "Patel",
  phone: "0412345678",
  email: "sam@example.com",
  address: "12 Solar Street",
};

describe("signUpSchema password", () => {
  it("rejects a password shorter than the backend minimum of 8", () => {
    const parsed = signUpSchema.safeParse({ ...signupBase, password: "solar12" });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.flatten().fieldErrors.password?.[0]).toMatch(/8 characters/);
    }
  });

  it("accepts an 8 character password", () => {
    expect(signUpSchema.safeParse({ ...signupBase, password: "solar123" }).success).toBe(true);
  });
});

describe("signInSchema password", () => {
  it("still accepts a password shorter than the signup minimum", () => {
    expect(
      signInSchema.safeParse({
        email: "sam@example.com",
        password: "short1",
        remember: false,
      }).success,
    ).toBe(true);
  });

  it("still requires a password", () => {
    const parsed = signInSchema.safeParse({
      email: "sam@example.com",
      password: "",
      remember: false,
    });
    expect(parsed.success).toBe(false);
  });
});
