import Link from "next/link";
import { type RequestFilters, requestsHref } from "@/lib/request-filters";
import { STATUSES, TEAMS } from "@/lib/request-model";
import { cn } from "@/lib/utils";

/**
 * Two rows of links, one for team and one for status. Each link keeps the
 * other filter, so every filtered list has its own address.
 */
export function RequestFilterLinks({ filters }: { filters: RequestFilters }) {
  return (
    <nav aria-label="Filters" className="mb-6 flex flex-col gap-2">
      <FilterRow
        label="Team"
        options={TEAMS}
        current={filters.team}
        hrefFor={(team) => requestsHref({ ...filters, team })}
      />
      <FilterRow
        label="Status"
        options={STATUSES}
        current={filters.status}
        hrefFor={(status) => requestsHref({ ...filters, status })}
      />
    </nav>
  );
}

function FilterRow<T extends string>({
  label,
  options,
  current,
  hrefFor,
}: {
  label: string;
  options: readonly T[];
  current: T | undefined;
  hrefFor: (value: T | undefined) => string;
}) {
  const links: { value: T | undefined; text: string }[] = [
    { value: undefined, text: "All" },
    ...options.map((value) => ({ value, text: value })),
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 text-sm">
      <span className="w-16 text-muted-foreground">{label}</span>
      {links.map(({ value, text }) => {
        const active = value === current;
        return (
          <Link
            key={text}
            href={hrefFor(value)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-md px-2 py-1 transition-colors hover:bg-muted",
              active && "bg-muted font-medium",
            )}
          >
            {text}
          </Link>
        );
      })}
    </div>
  );
}
