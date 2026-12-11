import { z } from "zod";

// Pure data: no database code, so Client Components may import this module.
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
export const workRequestSchema = requestSchema.extend({
  id: z.uuid(),
  status: z.enum(STATUSES),
  createdAt: z.date(),
});

export type WorkRequest = z.infer<typeof workRequestSchema>;
