import { describe, expect, it } from "vitest";
import { getPolicy, listPolicies, parsePolicy } from "@/lib/policies";

const source = (frontMatter: string, body = "## Section\n\nSome text.") =>
  `---\n${frontMatter}\n---\n\n${body}\n`;

const valid = `title: Expenses
summary: What you can claim.
owner: Finance
updated: 2026-11-02`;

describe("the policies in content/policies", () => {
  const policies = listPolicies();

  it("are the eight company policies, all valid", () => {
    expect(policies.map((p) => p.slug).sort()).toEqual([
      "annual-leave",
      "code-of-conduct",
      "data-protection",
      "equipment",
      "expenses",
      "it-security",
      "remote-work",
      "travel",
    ]);
  });

  it("are sorted by title", () => {
    const titles = policies.map((p) => p.title);
    expect(titles).toEqual([...titles].sort((a, b) => a.localeCompare(b)));
  });

  it("only link to policies that exist", () => {
    const slugs = new Set(policies.map((p) => p.slug));
    for (const policy of policies) {
      for (const [, slug] of policy.body.matchAll(
        /\]\(\/policies\/([a-z0-9-]+)/g,
      )) {
        expect(slugs, `${policy.slug} links to ${slug}`).toContain(slug);
      }
    }
  });

  it("can be looked up by slug", () => {
    expect(getPolicy("travel")?.title).toBe("Travel");
    expect(getPolicy("no-such-policy")).toBeUndefined();
  });
});

describe("parsePolicy", () => {
  it("reads the front matter and body", () => {
    const policy = parsePolicy("expenses", source(valid));
    expect(policy).toMatchObject({
      slug: "expenses",
      title: "Expenses",
      summary: "What you can claim.",
      owner: "Finance",
      body: "## Section\n\nSome text.",
    });
    expect(policy.updated.toISOString().slice(0, 10)).toBe("2026-11-02");
  });

  it("accepts a quoted date", () => {
    const policy = parsePolicy(
      "expenses",
      source(valid.replace("2026-11-02", '"2026-11-02"')),
    );
    expect(policy.updated).toBeInstanceOf(Date);
  });

  it.each([
    ["a missing field", valid.replace("owner: Finance\n", "")],
    ["an empty title", valid.replace("title: Expenses", 'title: "  "')],
    ["a misspelt key", valid.replace("summary:", "sumary:")],
    ["an invalid date", valid.replace("2026-11-02", "next week")],
  ])("rejects %s, naming the policy", (_label, frontMatter) => {
    expect(() => parsePolicy("expenses", source(frontMatter))).toThrow(
      /Policy "expenses": invalid front matter/,
    );
  });

  it("rejects JavaScript front matter without running it", () => {
    const js = `---js\n{ title: (globalThis.ran = true, "Expenses") }\n---\n\nBody.\n`;
    expect(() => parsePolicy("expenses", js)).toThrow(/only YAML/);
    expect((globalThis as { ran?: boolean }).ran).toBeUndefined();
  });

  it("rejects an empty body", () => {
    expect(() => parsePolicy("expenses", source(valid, "  "))).toThrow(
      /body is empty/,
    );
  });

  it.each(["Expenses", "expenses_2", "-expenses", "expenses policy"])(
    "rejects the file name %j",
    (slug) => {
      expect(() => parsePolicy(slug, source(valid))).toThrow(/kebab-case slug/);
    },
  );
});
