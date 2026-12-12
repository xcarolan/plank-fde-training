import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b px-6 py-4">
      <Link href="/" className="text-lg font-semibold">
        WorkBot
      </Link>
      <nav className="flex gap-1">
        <Link href="/requests" className={buttonVariants({ variant: "ghost" })}>
          Requests
        </Link>
        <Link href="/policies" className={buttonVariants({ variant: "ghost" })}>
          Policies
        </Link>
        <Link href="/admin" className={buttonVariants({ variant: "ghost" })}>
          Admin
        </Link>
      </nav>
    </header>
  );
}
