import type { z } from "zod";
import {
  getRequestSchema,
  postRequestSchema,
  type GetResponse,
  type PostResponse,
  type RequestResponse,
} from "@/app/api/requests/types";
import { createRequest, listRequests } from "@/lib/requests";
import type { WorkRequest } from "@/lib/request-model";

// GET /api/requests?limit=50: the newest requests, newest first.
export async function GET(request: Request) {
  // Reading the URL also makes Next.js answer per request instead of prerendering.
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const result = getRequestSchema.safeParse(query);
  if (!result.success) return invalid(result.error);

  return Response.json({
    requests: (await listRequests({ limit: result.data.limit })).map(
      toResponse,
    ),
  } satisfies GetResponse);
}

// POST /api/requests: creates a request from a JSON body.
export async function POST(request: Request) {
  // Only JSON: a cross-site form can't send this type without a CORS preflight.
  const type = request.headers.get("content-type") ?? "";
  if (type.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json(
      {
        error: "Unsupported media type",
        issues: [
          { path: "", message: "Content-Type must be application/json" },
        ],
      },
      { status: 415 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: "Invalid request",
        issues: [{ path: "", message: "Body must be JSON" }],
      },
      { status: 400 },
    );
  }

  const result = postRequestSchema.safeParse(body);
  if (!result.success) return invalid(result.error);

  return Response.json(
    toResponse(await createRequest(result.data)) satisfies PostResponse,
    { status: 201 },
  );
}

function toResponse(request: WorkRequest): RequestResponse {
  return { ...request, createdAt: request.createdAt.toISOString() };
}

// Only the path and message of each issue, never the submitted input.
function invalid(error: z.ZodError) {
  return Response.json(
    {
      error: "Invalid request",
      issues: error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message,
      })),
    },
    { status: 400 },
  );
}
