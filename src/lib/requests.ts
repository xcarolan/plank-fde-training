import { z } from "zod";
import { query } from "@/lib/db";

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

type RequestRow = {
  id: string;
  title: string;
  details: string;
  team: WorkRequest["team"];
  priority: WorkRequest["priority"];
  status: Status;
  created_at: Date;
};

const COLUMNS = "id, title, details, team, priority, status, created_at";

function toRequest(row: RequestRow): WorkRequest {
  return {
    id: row.id,
    title: row.title,
    details: row.details,
    team: row.team,
    priority: row.priority,
    status: row.status,
    createdAt: new Date(row.created_at),
  };
}

/** Validates the input and stores a new Open request. Throws a ZodError if the input is invalid. */
export async function createRequest(input: unknown): Promise<WorkRequest> {
  const { title, details, team, priority } = requestSchema.parse(input);
  const [row] = await query<RequestRow>(
    `INSERT INTO requests (id, title, details, team, priority, status)
     VALUES ($1, $2, $3, $4, $5, 'Open')
     RETURNING ${COLUMNS}`,
    [crypto.randomUUID(), title, details, team, priority],
  );
  return toRequest(row);
}

/**
 * Requests, newest first, optionally only those for one team and/or with one
 * status, and at most `limit` of them when it is given.
 */
export async function listRequests({
  limit,
  team,
  status,
}: {
  limit?: number;
  team?: WorkRequest["team"];
  status?: Status;
} = {}): Promise<WorkRequest[]> {
  const rows = await query<RequestRow>(
    `SELECT ${COLUMNS} FROM requests
     WHERE ($1::text IS NULL OR team = $1)
       AND ($2::text IS NULL OR status = $2)
     ORDER BY seq DESC
     LIMIT $3`,
    // A null LIMIT means no limit.
    [team ?? null, status ?? null, limit ?? null],
  );
  return rows.map(toRequest);
}

/** The request with this id, or undefined if there is none. */
export async function getRequest(id: string): Promise<WorkRequest | undefined> {
  const [row] = await query<RequestRow>(
    `SELECT ${COLUMNS} FROM requests WHERE id = $1`,
    [id],
  );
  return row && toRequest(row);
}

/**
 * Moves a request to `status` if its current status allows it. Returns the
 * updated request, or undefined if there is no such request or the move isn't
 * allowed.
 */
export async function updateRequestStatus(
  id: string,
  status: Status,
): Promise<WorkRequest | undefined> {
  // The statuses a request may move to `status` from.
  const from = STATUSES.filter((s) => STATUS_TRANSITIONS[s].includes(status));
  const [row] = await query<RequestRow>(
    `UPDATE requests SET status = $2
     WHERE id = $1 AND status = ANY($3::text[])
     RETURNING ${COLUMNS}`,
    [id, status, from],
  );
  return row && toRequest(row);
}

/** How many requests have each status, including statuses with none. */
export async function countRequestsByStatus(): Promise<Record<Status, number>> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
    Status,
    number
  >;
  const rows = await query<{ status: Status; count: number }>(
    "SELECT status, count(*)::int AS count FROM requests GROUP BY status",
  );
  for (const { status, count } of rows) counts[status] = count;
  return counts;
}
