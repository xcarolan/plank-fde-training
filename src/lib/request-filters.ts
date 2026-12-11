import { z } from "zod";
import { STATUSES, TEAMS } from "@/lib/request-model";

// Each filter is either a known value or absent. Anything else in the query
// (an unknown team, a repeated key, a typo) is ignored rather than an error,
// so a bad link still shows a list.
export const requestFiltersSchema = z.object({
  team: z.enum(TEAMS).optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
});

export type RequestFilters = z.infer<typeof requestFiltersSchema>;

type SearchParams = Record<string, string | string[] | undefined>;

/** The filters in a page's search params, ignoring unknown values. */
export function parseRequestFilters(
  searchParams: SearchParams,
): RequestFilters {
  return requestFiltersSchema.parse(searchParams);
}

/** The address of the requests list with these filters, e.g. `/requests?team=Support`. */
export function requestsHref({ team, status }: RequestFilters): string {
  const query = new URLSearchParams();
  if (team) query.set("team", team);
  if (status) query.set("status", status);
  const search = query.toString();
  return search ? `/requests?${search}` : "/requests";
}
