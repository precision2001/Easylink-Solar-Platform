import { describe, expect, it } from "vitest";
import {
  signupAttribution,
  signupSuccessMessage,
} from "@/lib/auth/signup-attribution";

function params(query: Record<string, string>) {
  return { get: (name: string) => query[name] ?? null };
}

describe("signupAttribution", () => {
  it("keeps checkout from and a referral code", () => {
    expect(
      signupAttribution(
        params({
          from: "/installers/checkout?level=standard&designs=30&code=AILAUNCH",
          ref: "FRIEND1",
        }),
      ),
    ).toEqual({
      from: "/installers/checkout?level=standard&designs=30&code=AILAUNCH",
      referralCode: "FRIEND1",
    });
  });

  it("drops a referral that would fail the schema so signup is not blocked", () => {
    expect(signupAttribution(params({ ref: "ab", from: "" }))).toEqual({});
  });
});

describe("signupSuccessMessage", () => {
  it("tells the installer to verify email before returning to checkout", () => {
    expect(signupSuccessMessage(undefined, true)).toMatch(/Check your email/);
    expect(signupSuccessMessage(undefined, true)).toMatch(/sign in/);
  });

  it("keeps an API message that already talks about verification", () => {
    expect(signupSuccessMessage("Verify your inbox.", false)).toBe("Verify your inbox.");
  });

  it("adds a verify step when the API only says the account is ready", () => {
    expect(signupSuccessMessage("Account created successfully.", false)).toMatch(/Check your email/);
  });
});
