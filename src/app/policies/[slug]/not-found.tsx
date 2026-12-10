import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

export default function PolicyNotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-16">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-2xl font-semibold">Policy not found</h1>
        <p className="text-muted-foreground">
          There is no policy at this address. It may have been renamed.
        </p>
        <div>
          <Link href="/policies" className={buttonVariants()}>
            All policies
          </Link>
        </div>
      </main>
    </>
  );
}
