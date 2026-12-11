import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RequestFilterLinks } from "@/components/request-filters";
import { RequestsTable } from "@/components/requests-table";
import { SiteHeader } from "@/components/site-header";
import { PageView } from "@/components/page-view";
import { buttonVariants } from "@/components/ui/button";
import { parseRequestFilters } from "@/lib/request-filters";
import { listRequests } from "@/lib/requests";

export const metadata: Metadata = { title: "Requests" };

// The list shows this many of the newest requests.
const PAGE_SIZE = 50;

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Requests</h1>
          <Link href="/requests/new" className={buttonVariants()}>
            New request
          </Link>
        </div>
        <Suspense
          fallback={<p className="text-sm text-muted-foreground">Loading…</p>}
        >
          <RequestsList searchParams={searchParams} />
        </Suspense>
      </main>
      <PageView event="requests_viewed" />
    </>
  );
}

async function RequestsList({
  searchParams,
}: {
  searchParams: PageProps<"/requests">["searchParams"];
}) {
  // Reading the query waits for a real request, so the list (which lives in
  // the database) is read per request, not at build time.
  const filters = parseRequestFilters(await searchParams);
  const filtered = filters.team !== undefined || filters.status !== undefined;
  // Ask for one extra to learn whether there are more than a page's worth.
  const newest = await listRequests({ ...filters, limit: PAGE_SIZE + 1 });
  const requests = newest.slice(0, PAGE_SIZE);
  const hasMore = newest.length > PAGE_SIZE;

  if (requests.length === 0 && filtered) {
    return (
      <>
        <RequestFilterLinks filters={filters} />
        <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed px-6 py-16 text-center">
          <p className="font-medium">No requests match these filters</p>
          <Link
            href="/requests"
            className={buttonVariants({ variant: "outline" })}
          >
            Clear filters
          </Link>
        </div>
      </>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed px-6 py-16 text-center">
        <p className="font-medium">No requests yet</p>
        <p className="text-sm text-muted-foreground">
          When someone submits a request, it shows up here.
        </p>
        <Link
          href="/requests/new"
          className={buttonVariants({ variant: "outline" })}
        >
          Submit the first request
        </Link>
      </div>
    );
  }

  return (
    <>
      <RequestFilterLinks filters={filters} />
      <RequestsTable requests={requests} />
      {hasMore && (
        <p className="mt-4 text-sm text-muted-foreground">
          Showing the {PAGE_SIZE} newest {filtered ? "matching " : ""}
          requests.
        </p>
      )}
    </>
  );
}
