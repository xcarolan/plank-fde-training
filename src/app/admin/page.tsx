import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { RequestsTable } from "@/components/requests-table";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { countRequestsByStatus, listRequests } from "@/lib/requests";
import { STATUSES } from "@/lib/request-model";

export const metadata: Metadata = { title: "Admin" };

const LATEST = 5;

export default function AdminOverviewPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <Suspense
        fallback={
          <p className="mt-8 text-sm text-muted-foreground">Loading…</p>
        }
      >
        <OverviewContent />
      </Suspense>
    </>
  );
}

async function OverviewContent() {
  // Counts and requests change as people submit, so read them per request.
  await connection();
  const [counts, latest] = await Promise.all([
    countRequestsByStatus(),
    listRequests({ limit: LATEST }),
  ]);

  return (
    <>
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {STATUSES.map((status) => (
          <Card key={status}>
            <CardHeader>
              <CardDescription>{status}</CardDescription>
              <CardTitle className="text-3xl font-normal tabular-nums">
                {counts[status]}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <section className="mt-10" aria-labelledby="latest-requests">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="latest-requests" className="text-sm text-muted-foreground">
            Latest requests
          </h2>
          <Link
            href="/requests"
            className={buttonVariants({ variant: "ghost" })}
          >
            All requests
          </Link>
        </div>
        {latest.length > 0 ? (
          <RequestsTable requests={latest} />
        ) : (
          <p className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
            No requests yet.
          </p>
        )}
      </section>
    </>
  );
}
