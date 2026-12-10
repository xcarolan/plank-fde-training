import { describe, expect, it } from "vitest";
import { parseRequestFilters, requestsHref } from "@/lib/request-filters";

describe("parseRequestFilters", () => {
  it("reads a known team and status", () => {
    expect(
      parseRequestFilters({ team: "Support", status: "In Progress" }),
    ).toEqual({
      team: "Support",
      status: "In Progress",
    });
  });

  it("treats no query as no filters", () => {
    expect(parseRequestFilters({})).toEqual({});
  });

  it.each([
    ["an unknown team", { team: "Marketing" }],
    ["the wrong case", { team: "support" }],
    ["an empty value", { team: "" }],
    ["a repeated key", { team: ["Support", "Finance"] }],
  ])("ignores %s", (_label, query) => {
    expect(parseRequestFilters(query).team).toBeUndefined();
  });

  it("keeps a valid filter when the other is unknown, and ignores extra keys", () => {
    expect(
      parseRequestFilters({ team: "Finance", status: "Archived", page: "2" }),
    ).toEqual({ team: "Finance", status: undefined });
  });
});

describe("requestsHref", () => {
  it("is the plain list with no filters", () => {
    expect(requestsHref({})).toBe("/requests");
  });

  it("puts each filter in the query, encoded", () => {
    expect(requestsHref({ team: "Support" })).toBe("/requests?team=Support");
    expect(requestsHref({ team: "Finance", status: "In Progress" })).toBe(
      "/requests?team=Finance&status=In+Progress",
    );
  });

  it("round-trips through the parser", () => {
    const filters = { team: "Operations", status: "In Progress" } as const;
    const query = new URL(requestsHref(filters), "http://localhost")
      .searchParams;
    expect(parseRequestFilters(Object.fromEntries(query))).toEqual(filters);
  });
});
