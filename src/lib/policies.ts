import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { config } from "@/lib/config";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// gray-matter runs `---js` front matter as code by default. Policies are
// content, so only YAML is allowed.
const noCode = () => {
  throw new Error("only YAML front matter is allowed");
};
const YAML_ONLY = { js: noCode, javascript: noCode };

// Strict, so a misspelt front matter key fails loudly instead of being dropped.
export const policyFrontMatterSchema = z.strictObject({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  owner: z.string().trim().min(1),
  // YAML reads an unquoted 2026-11-02 as a Date; a quoted one stays a string.
  updated: z.coerce.date(),
});

export type Policy = z.infer<typeof policyFrontMatterSchema> & {
  slug: string;
  /** The Markdown after the front matter. */
  body: string;
};

/** Parses and validates one policy file. Throws, naming the slug, if it is invalid. */
export function parsePolicy(slug: string, source: string): Policy {
  if (!SLUG.test(slug)) {
    throw new Error(`Policy "${slug}": file name must be a kebab-case slug`);
  }
  const { data, content } = matter(source, { engines: YAML_ONLY });
  const result = policyFrontMatterSchema.safeParse(data);
  if (!result.success) {
    throw new Error(
      `Policy "${slug}": invalid front matter: ${z.prettifyError(result.error)}`,
    );
  }
  const body = content.trim();
  if (!body) throw new Error(`Policy "${slug}": body is empty`);
  return { ...result.data, slug, body };
}

/**
 * Reads and validates every policy in content/policies, sorted by title. The
 * paths are written out in full so the bundler can see which files are read.
 */
export function readPolicies(): Policy[] {
  return (
    fs
      .readdirSync(path.join(process.cwd(), "content", "policies"))
      // CLAUDE.md is the guide for writing policies, not a policy.
      .filter((file) => file.endsWith(".md") && file !== "CLAUDE.md")
      .map((file) =>
        parsePolicy(
          file.slice(0, -".md".length),
          fs.readFileSync(
            path.join(process.cwd(), "content", "policies", file),
            "utf8",
          ),
        ),
      )
      .sort((a, b) => a.title.localeCompare(b.title))
  );
}

// In production the files only change with a deploy, so read them once per
// server. Under `next dev`, read them each time so edits show straight away.
let cached: Policy[] | undefined;

/** Every policy, sorted by title. */
export function listPolicies(): Policy[] {
  if (config.dev) return readPolicies();
  cached ??= readPolicies();
  return cached;
}

/** The policy with this slug, or undefined if there is none. */
export function getPolicy(slug: string): Policy | undefined {
  return listPolicies().find((p) => p.slug === slug);
}
