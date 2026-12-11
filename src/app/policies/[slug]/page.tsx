import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatPolicyDate, PolicyMarkdown } from "@/components/policy-markdown";
import { SiteHeader } from "@/components/site-header";
import { getPolicy, listPolicies } from "@/lib/policies";

// Every policy is known at build time, so each page is prerendered.
export function generateStaticParams() {
  return listPolicies().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const policy = getPolicy((await params).slug);
  return { title: policy?.title ?? "Policy not found" };
}

export default async function PolicyPage({
  params,
}: PageProps<"/policies/[slug]">) {
  const policy = getPolicy((await params).slug);
  if (!policy) notFound();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
        <Link
          href="/policies"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← All policies
        </Link>
        <article className="mt-6">
          <h1 className="text-3xl font-semibold">{policy.title}</h1>
          <p className="mt-2 text-muted-foreground">{policy.summary}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Owned by {policy.owner} · updated{" "}
            <time dateTime={policy.updated.toISOString().slice(0, 10)}>
              {formatPolicyDate(policy.updated)}
            </time>
          </p>
          <div className="mt-8 border-t pt-2">
            <PolicyMarkdown>{policy.body}</PolicyMarkdown>
          </div>
        </article>
      </main>
    </>
  );
}
