import { describe, expect, it } from "vitest";
import { getFaqDocuments, retrieveFaqContext } from "./faqDocuments";

describe("EasyLink AI chat FAQ knowledge", () => {
  it("loads the December 2026 FAQ as one chunk per question", async () => {
    const docs = await getFaqDocuments();
    const faq = docs.filter((d) => d.metadata.source === "easylink-ai-faq-knowledge.md");
    expect(faq.length).toBeGreaterThan(100);
    expect(faq.some((d) => d.pageContent.includes("Q: Is there a cooling-off period?"))).toBe(true);
  });

  it("retrieves the right answer for common questions", async () => {
    expect(await retrieveFaqContext("What is your phone number and how can I contact you?")).toContain("02 9070 1201");
    expect(await retrieveFaqContext("Do you clean panels with drones?")).toMatch(/drone/i);
    expect(await retrieveFaqContext("battery rebate 2026")).toContain("Cheaper Home Batteries");
  });
});
