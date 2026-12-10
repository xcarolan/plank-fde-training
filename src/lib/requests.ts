import { z } from "zod";

// The lists the intake form's selects are filled from.
export const TEAMS = ["Operations", "Support", "Finance"] as const;
export const PRIORITIES = ["Low", "Normal", "High"] as const;
export const STATUSES = ["Open", "In Progress", "Done"] as const;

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
    .max(120, "Keep the title under 120 characters"),
  details: blankAsMissing(
    z
      .string()
      .trim()
      .max(2000, "Keep the details under 2000 characters")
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

/** All requests, newest first. Returns copies, so callers cannot change the store. */
export function listRequests(): WorkRequest[] {
  return structuredClone(requests());
}
