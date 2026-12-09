import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between border-b px-6 py-4">
      <Link href="/" className="text-lg font-semibold">
        WorkBot
      </Link>
      <Link href="/settings" className={buttonVariants({ variant: "ghost" })}>
        Settings
      </Link>
    </header>
  );
}
