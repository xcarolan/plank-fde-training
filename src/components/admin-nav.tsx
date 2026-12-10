"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type AdminNavItem = { href: string; label: string };

// The only client part of the admin shell: it needs the current path to mark
// the active link.
export function AdminNav({ items }: { items: readonly AdminNavItem[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-col gap-1">
      <p className="mb-2 px-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        Admin
      </p>
      {items.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-muted",
              active && "bg-muted font-medium",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
