import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { GET, POST } from "@/app/api/requests/route";
import {
  getResponseSchema,
  postResponseSchema,
} from "@/app/api/requests/types";

const errorResponseSchema = z.strictObject({
  error: z.literal("Invalid request"),
  issues: z
    .array(z.strictObject({ path: z.string(), message: z.string() }))
    .min(1),
});

const url = "http://localhost/api/requests";

function post(body: unknown) {
  return POST(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const valid = {
  title: "  Refund for order 4411 ",
  team: "Finance",
};

beforeEach(() => {
  delete (globalThis as { __workbotRequests?: unknown }).__workbotRequests;
});

describe("POST /api/requests", () => {
  it("creates a request and returns it with status 201", async () => {
    const response = await post(valid);
    expect(response.status).toBe(201);
    const body = postResponseSchema.parse(await response.json());
    expect(body).toMatchObject({
      title: "Refund for order 4411",
      details: "",
      team: "Finance",
      priority: "Normal",
      status: "Open",
    });
  });

  it("rejects input the schema rejects with trimmed issues", async () => {
    const response = await post({
      title: " ",
      team: "Marketing",
      priority: "Urgent",
    });
    expect(response.status).toBe(400);
    const body = errorResponseSchema.parse(await response.json());
    expect(body.issues.map((i) => i.path).sort()).toEqual([
      "priority",
      "team",
      "title",
    ]);
    expect(JSON.stringify(body)).not.toContain("Marketing");
  });

  it("rejects a body that is not JSON", async () => {
    const response = await post("{not json");
    expect(response.status).toBe(400);
    errorResponseSchema.parse(await response.json());
  });
});

describe("GET /api/requests", () => {
  it("returns the requests, newest first", async () => {
    await post({ ...valid, title: "First" });
    await post({ ...valid, title: "Second" });

    const response = await GET(new Request(url));
    expect(response.status).toBe(200);
    const body = getResponseSchema.parse(await response.json());
    expect(body.requests.map((r) => r.title)).toEqual(["Second", "First"]);
  });

  it("honours the limit", async () => {
    for (const title of ["A", "B", "C"]) await post({ ...valid, title });

    const response = await GET(new Request(`${url}?limit=2`));
    const body = getResponseSchema.parse(await response.json());
    expect(body.requests.map((r) => r.title)).toEqual(["C", "B"]);
  });

  it.each(["0", "101", "2.5", "abc"])(
    "rejects limit=%s with status 400",
    async (limit) => {
      const response = await GET(new Request(`${url}?limit=${limit}`));
      expect(response.status).toBe(400);
      errorResponseSchema.parse(await response.json());
    },
  );
});
