import { describe, expect, it } from "vitest";
import { isVisitorId } from "@/lib/visitor";

describe("isVisitorId", () => {
  it("accepts a random UUID", () => {
    expect(isVisitorId(crypto.randomUUID())).toBe(true);
  });

  it.each([
    undefined,
    "",
    "alice@example.com",
    "not-a-uuid",
    "3F0C8E0A-6C1B-4D6E-9A59-2B7F1D9C4E21",
  ])("rejects %j", (value) => {
    expect(isVisitorId(value)).toBe(false);
  });
});
