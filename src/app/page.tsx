import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight">WorkBot</h1>
        <p className="text-lg leading-8 text-muted-foreground">
          WorkBot is an enterprise workflow platform. It automates the routine
          steps of business processes, such as requests, approvals and
          hand-offs, so teams spend their time on the work itself.
        </p>
        <div className="flex gap-3">
          <Link href="/admin/settings" className={buttonVariants()}>
            Settings
          </Link>
          <Link
            href="/api/health"
            className={buttonVariants({ variant: "outline" })}
          >
            Health check
          </Link>
        </div>
      </main>
    </>
  );
}
