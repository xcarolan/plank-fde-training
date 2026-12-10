import type { z } from "zod";
import {
  getRequestSchema,
  postRequestSchema,
  type GetResponse,
  type PostResponse,
  type RequestResponse,
} from "@/app/api/requests/types";
import { createRequest, listRequests, type WorkRequest } from "@/lib/requests";

// GET /api/requests?limit=50: the newest requests, newest first.
export async function GET(request: Request) {
  // Reading the URL also makes Next.js answer per request instead of prerendering.
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const result = getRequestSchema.safeParse(query);
  if (!result.success) return invalid(result.error);

  return Response.json({
    requests: listRequests({ limit: result.data.limit }).map(toResponse),
  } satisfies GetResponse);
}

// POST /api/requests: creates a request from a JSON body.
export async function POST(request: Request) {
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
    toResponse(createRequest(result.data)) satisfies PostResponse,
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
