import { query } from "@/lib/db";
import {
  requestSchema,
  STATUS_TRANSITIONS,
  STATUSES,
  workRequestSchema,
  type Status,
  type WorkRequest,
} from "@/lib/request-model";

// Every row read from the database goes through the schema, so a row that
// doesn't match the model fails here rather than deep inside a page.
const parseRows = (rows: unknown[]): WorkRequest[] =>
  rows.map((row) => workRequestSchema.parse(row));

const COLUMNS = `id, title, details, team, priority, status, created_at as "createdAt"`;

/** Validates the input and stores a new Open request. Throws a ZodError if the input is invalid. */
export async function createRequest(input: unknown): Promise<WorkRequest> {
  const { title, details, team, priority } = requestSchema.parse(input);
  const [request] = parseRows(
    await query(
      `insert into requests (title, details, team, priority)
     values ($1, $2, $3, $4)
     returning ${COLUMNS}`,
      [title, details, team, priority],
    ),
  );
  return request;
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
  // A null filter or limit means "any".
  return parseRows(
    await query(
      `select ${COLUMNS} from requests
     where ($1::text is null or team = $1)
       and ($2::text is null or status = $2)
     order by created_at desc, seq desc
     limit $3::int`,
      [team ?? null, status ?? null, limit ?? null],
    ),
  );
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The request with this id, or undefined when there is none. */
export async function getRequest(id: string): Promise<WorkRequest | undefined> {
  // The id column is a uuid, so anything else can't match (and would make the query fail).
  if (!UUID.test(id)) return undefined;
  const [request] = parseRows(
    await query(`select ${COLUMNS} from requests where id = $1`, [id]),
  );
  return request;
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
  const request = await getRequest(id);
  if (!request || !STATUS_TRANSITIONS[request.status].includes(status)) {
    return undefined;
  }
  // Match on the status we checked, so a concurrent change can't be overwritten.
  const [updated] = parseRows(
    await query(
      `update requests set status = $2
     where id = $1 and status = $3
     returning ${COLUMNS}`,
      [id, status, request.status],
    ),
  );
  return updated;
}

/** How many requests have each status, including statuses with none. */
export async function countRequestsByStatus(): Promise<Record<Status, number>> {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<
    Status,
    number
  >;
  const rows = await query<{ status: Status; count: number }>(
    `select status, count(*)::int as count from requests group by status`,
  );
  for (const { status, count } of rows) counts[status] = count;
  return counts;
}
