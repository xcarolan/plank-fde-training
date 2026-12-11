import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

export default function RequestNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold">Request not found</h1>
        <p className="text-muted-foreground">
          There is no request at this address. It may have been mistyped.
        </p>
        <div>
          <Link href="/requests" className={buttonVariants()}>
            All requests
          </Link>
        </div>
      </main>
    </>
  );
}
