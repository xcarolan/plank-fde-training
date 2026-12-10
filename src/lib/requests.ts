import { z } from "zod";

// The lists the intake form's selects are filled from.
export const TEAMS = ["Operations", "Support", "Finance"] as const;
export const PRIORITIES = ["Low", "Normal", "High"] as const;
export const STATUSES = ["Open", "In Progress", "Done"] as const;

export const TITLE_MAX = 120;
export const DETAILS_MAX = 2000;

// Forms send "" for an unchosen select and FormData.get gives null for a
// missing field; treat both as "not given" so the defaults apply.
function blankAsMissing<T extends z.ZodType>(schema: T) {
  return z.preprocess((v) => (v === "" || v === null ? undefined : v), schema);
}

export const requestSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Enter a title")
    .max(TITLE_MAX, `Keep the title under ${TITLE_MAX} characters`),
  details: blankAsMissing(
    z
      .string()
      .trim()
      .max(DETAILS_MAX, `Keep the details under ${DETAILS_MAX} characters`)
      .default(""),
  ),
  team: z.enum(TEAMS, { error: "Choose a team" }),
  priority: blankAsMissing(
    z.enum(PRIORITIES, { error: "Choose a priority" }).default("Normal"),
  ),
});

/** A validated request, after trimming and defaults. */
export type RequestInput = z.infer<typeof requestSchema>;

export type Status = (typeof STATUSES)[number];

/** The statuses a request in each status can move to. */
export const STATUS_TRANSITIONS: Record<Status, readonly Status[]> = {
  Open: ["In Progress", "Done"],
  "In Progress": ["Done", "Open"],
  Done: ["Open"],
};

/** A request as stored: the validated fields plus what the app assigns. */
export type WorkRequest = RequestInput & {
  id: string;
  status: Status;
  createdAt: Date;
};

// Kept on globalThis so every module instance (and dev hot reloads) share one list.
const store = globalThis as typeof globalThis & {
  __workbotRequests?: WorkRequest[];
};

function requests(): WorkRequest[] {
  store.__workbotRequests ??= [];
  return store.__workbotRequests;
}

/** Validates the input and stores a new Open request. Throws a ZodError if the input is invalid. */
export function createRequest(input: unknown): WorkRequest {
  const request: WorkRequest = {
    ...requestSchema.parse(input),
    id: crypto.randomUUID(),
    status: "Open",
    createdAt: new Date(),
  };
  requests().unshift(request);
  return structuredClone(request);
}

/**
 * Requests, newest first, optionally only those for one team and/or with one
 * status, and at most `limit` of them when it is given. Returns copies, so
 * callers cannot change the store, and copies only what it returns.
 */
export function listRequests({
  limit,
  team,
  status,
}: {
  limit?: number;
  team?: WorkRequest["team"];
  status?: Status;
} = {}): WorkRequest[] {
  // Stop at the limit, so the cost follows the page size, not the store size.
  const matching: WorkRequest[] = [];
  for (const r of requests()) {
    if (limit !== undefined && matching.length >= limit) break;
    if (team !== undefined && r.team !== team) continue;
    if (status !== undefined && r.status !== status) continue;
    matching.push(r);
  }
  return structuredClone(matching);
}

/** The request with this id, or undefined if there is none. Returns a copy. */
export function getRequest(id: string): WorkRequest | undefined {
  const request = requests().find((r) => r.id === id);
  return request && structuredClone(request);
}

/**
 * Moves a request to `status` if its current status allows it. Returns a copy
 * of the updated request, or undefined if there is no such request or the
 * move isn't allowed.
 */
export function updateRequestStatus(
  id: string,
  status: Status,
): WorkRequest | undefined {
  const request = requests().find((r) => r.id === id);
  if (!request || !STATUS_TRANSITIONS[request.status].includes(status)) {
    return undefined;
  }
  request.status = status;
  return structuredClone(request);
}

/** How many requests have each status, including statuses with none. */
export function countRequestsByStatus(): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
    Status,
    number
  >;
  for (const request of requests()) counts[request.status]++;
  return counts;
}
