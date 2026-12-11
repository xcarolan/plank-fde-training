import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { changeStatus } from "@/app/requests/actions";
import { PriorityBadge, StatusBadge } from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { getRequest } from "@/lib/requests";
import { STATUS_TRANSITIONS } from "@/lib/request-model";

export const metadata: Metadata = { title: "Request" };

export default function RequestPage({ params }: PageProps<"/requests/[id]">) {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
        <Link
          href="/requests"
          className="text-sm text-muted-foreground hover:text-foreground"
        >
          ← All requests
        </Link>
        <Suspense
          fallback={
            <p className="mt-6 text-sm text-muted-foreground">Loading…</p>
          }
        >
          {params.then(({ id }) => (
            <RequestDetail id={id} />
          ))}
        </Suspense>
      </main>
    </>
  );
}

async function RequestDetail({ id }: { id: string }) {
  // Requests change as people act on them, so look it up per request, not at build time.
  await connection();
  const request = await getRequest(id);
  if (!request) notFound();
  await track("request_viewed", {
    requestId: request.id,
    team: request.team,
  });

  return (
    <article className="mt-6">
      <h1 className="text-2xl font-semibold break-words">{request.title}</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        <Badge variant="outline">{request.team}</Badge>
        <PriorityBadge priority={request.priority} />
        <StatusBadge status={request.status} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Submitted{" "}
        <time dateTime={request.createdAt.toISOString()}>
          {formatDate(request.createdAt)}
        </time>
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {STATUS_TRANSITIONS[request.status].map((status) => (
          <form
            key={status}
            action={changeStatus.bind(null, request.id, status)}
          >
            <Button type="submit" variant="outline">
              Move to {status}
            </Button>
          </form>
        ))}
      </div>

      <h2 className="mt-8 text-sm font-medium">Details</h2>
      {request.details ? (
        <p className="mt-2 whitespace-pre-wrap break-words">
          {request.details}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">No details given.</p>
      )}
    </article>
  );
}

// Fixed locale and time zone, so the page doesn't depend on the server's.
const formatter = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

function formatDate(date: Date) {
  return `${formatter.format(date)} UTC`;
}
