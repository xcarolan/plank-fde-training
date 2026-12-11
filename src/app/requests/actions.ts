"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  createRequest,
  DETAILS_MAX,
  PRIORITIES,
  requestSchema,
  TEAMS,
  TITLE_MAX,
} from "@/lib/requests";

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

  await createRequest(result.data);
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
