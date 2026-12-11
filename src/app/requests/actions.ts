"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { track } from "@/lib/analytics";
import { createRequest, updateRequestStatus } from "@/lib/requests";
import {
  DETAILS_MAX,
  PRIORITIES,
  requestSchema,
  STATUSES,
  TEAMS,
  TITLE_MAX,
} from "@/lib/request-model";

type Field = "title" | "details" | "team" | "priority";

export type RequestFormState = {
  /** Messages per field, shown under that field. */
  errors?: Partial<Record<Field, string[]>>;
  /** What was submitted, so the form can show it again after an error. */
  values?: Partial<Record<Field, string>>;
};

export async function submitRequest(
  _prev: RequestFormState,
  formData: FormData,
): Promise<RequestFormState> {
  const input = {
    title: formData.get("title"),
    details: formData.get("details"),
    team: formData.get("team"),
    priority: formData.get("priority"),
  };

  const result = requestSchema.safeParse(input);
  if (!result.success) {
    return {
      errors: z.flattenError(result.error).fieldErrors,
      values: echoValues(input),
    };
  }

  const created = await createRequest(result.data);
  await track("request_submitted", {
    requestId: created.id,
    team: created.team,
    priority: created.priority,
  });
  revalidatePath("/requests");
  redirect("/requests");
}

// Sends back only what the form can show: text cut to the schema's limits and
// select values that are on the lists, so a huge body isn't reflected back.
function echoValues(input: Record<Field, FormDataEntryValue | null>) {
  const text = (value: FormDataEntryValue | null, max: number) =>
    typeof value === "string" ? value.slice(0, max) : undefined;
  const oneOf = (value: FormDataEntryValue | null, list: readonly string[]) =>
    typeof value === "string" && list.includes(value) ? value : undefined;

  return {
    title: text(input.title, TITLE_MAX),
    details: text(input.details, DETAILS_MAX),
    team: oneOf(input.team, TEAMS),
    priority: oneOf(input.priority, PRIORITIES),
  };
}

// Server Action arguments come from the client, so check them before use.
const changeStatusArgs = z.tuple([z.string().min(1), z.enum(STATUSES)]);

/**
 * Moves a request to a new status, then re-renders the current page. Bound to
 * the request id and target status by each button on the detail page.
 */
export async function changeStatus(id: unknown, status: unknown) {
  const args = changeStatusArgs.safeParse([id, status]);
  // A stale page can offer a move that is no longer allowed; refreshing shows
  // the request as it is now either way.
  if (args.success) {
    const updated = await updateRequestStatus(...args.data);
    if (updated) {
      await track("request_status_changed", {
        requestId: updated.id,
        team: updated.team,
        status: updated.status,
      });
    }
  }
  refresh();
}
