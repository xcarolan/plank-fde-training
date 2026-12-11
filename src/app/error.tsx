"use client"; // Error boundaries must be Client Components.

import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Shown when a page fails to render, for example because the database is
 * down. The error itself is logged on the server, not shown here.
 */
export default function Error({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <p className="text-sm font-medium text-muted-foreground">Error</p>
      <h1 className="text-3xl font-semibold tracking-tight">
        Something went wrong
      </h1>
      <p className="text-lg leading-8 text-muted-foreground">
        This page couldn&apos;t load. Try again in a moment.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => retry()}>Try again</Button>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          Back to home
        </Link>
      </div>
    </main>
  );
}
