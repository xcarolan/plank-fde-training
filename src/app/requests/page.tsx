import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PriorityBadge, StatusBadge } from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listRequests } from "@/lib/requests";

export const metadata: Metadata = { title: "Requests" };

// The list shows this many of the newest requests.
const PAGE_SIZE = 50;

export default function RequestsPage() {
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
          <RequestsTable />
        </Suspense>
      </main>
    </>
  );
}

async function RequestsTable() {
  // The list lives in server memory, so read it per request, not at build time.
  await connection();
  // Ask for one extra to learn whether there are more than a page's worth.
  const newest = listRequests({ limit: PAGE_SIZE + 1 });
  const requests = newest.slice(0, PAGE_SIZE);
  const hasMore = newest.length > PAGE_SIZE;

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
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Request</TableHead>
            <TableHead>Team</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {requests.map((request) => (
            <TableRow key={request.id}>
              <TableCell className="font-medium">{request.title}</TableCell>
              <TableCell>{request.team}</TableCell>
              <TableCell>
                <PriorityBadge priority={request.priority} />
              </TableCell>
              <TableCell>
                <StatusBadge status={request.status} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {hasMore && (
        <p className="mt-4 text-sm text-muted-foreground">
          Showing the {PAGE_SIZE} newest requests.
        </p>
      )}
    </>
  );
}
