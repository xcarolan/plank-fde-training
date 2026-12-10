"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createRequest, requestSchema } from "@/lib/requests";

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
    const values: Partial<Record<Field, string>> = {};
    for (const [key, value] of Object.entries(input)) {
      if (typeof value === "string") values[key as Field] = value;
    }
    return { errors: z.flattenError(result.error).fieldErrors, values };
  }

  createRequest(result.data);
  redirect("/requests");
}
