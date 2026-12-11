import { z } from "zod";
import {
  DETAILS_MAX,
  PRIORITIES,
  requestSchema,
  STATUSES,
  TEAMS,
  TITLE_MAX,
} from "@/lib/request-model";

/** A request as the API returns it: `createdAt` is an ISO 8601 string. */
export const requestResponseSchema = z.strictObject({
  id: z.uuid(),
  title: z.string().min(1).max(TITLE_MAX),
  details: z.string().max(DETAILS_MAX),
  team: z.enum(TEAMS),
  priority: z.enum(PRIORITIES),
  status: z.enum(STATUSES),
  createdAt: z.iso.datetime(),
});

export const getRequestSchema = z.object({
  // Digits only, so "0x10" or "1e1" aren't read as numbers; an empty
  // ?limit= counts as missing and gets the default.
  limit: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z
      .string()
      .regex(/^\d+$/, "limit must be a whole number")
      .transform(Number)
      .pipe(
        z
          .number()
          .min(1, "limit must be at least 1")
          .max(100, "limit must be at most 100"),
      )
      .default(50),
  ),
});
export const getResponseSchema = z.strictObject({
  requests: z.array(requestResponseSchema),
});

// The same schema the intake form uses, so both paths accept the same input.
export const postRequestSchema = requestSchema;
export const postResponseSchema = requestResponseSchema;

export type RequestResponse = z.infer<typeof requestResponseSchema>;
export type GetRequest = z.infer<typeof getRequestSchema>;
export type GetResponse = z.infer<typeof getResponseSchema>;
export type PostRequest = z.infer<typeof postRequestSchema>;
export type PostResponse = z.infer<typeof postResponseSchema>;
