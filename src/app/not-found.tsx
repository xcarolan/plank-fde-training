import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      <p className="text-sm font-medium text-muted-foreground">404</p>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-lg leading-8 text-muted-foreground">
        The page you are looking for does not exist or has moved.
      </p>
      <div>
        <Link href="/" className={buttonVariants()}>
          Back to home
        </Link>
      </div>
    </main>
  );
}
