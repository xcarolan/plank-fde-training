import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { formatPolicyDate } from "@/components/policy-markdown";
import { listPolicies } from "@/lib/policies";

export const metadata: Metadata = { title: "Policies" };

export default function PoliciesPage() {
  const policies = listPolicies();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-16">
        <h1 className="text-2xl font-semibold">Policies</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          How we work: what you can expect, and what we expect of you.
        </p>
        <ul className="mt-8 divide-y border-y">
          {policies.map((policy) => (
            <li key={policy.slug}>
              <Link
                href={`/policies/${policy.slug}`}
                className="block py-4 transition-colors hover:bg-muted/50"
              >
                <span className="font-medium">{policy.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {policy.summary}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {policy.owner} · updated {formatPolicyDate(policy.updated)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
