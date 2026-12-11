import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { query } from "@/lib/db";
import { GET, POST } from "@/app/api/requests/route";
import {
  getResponseSchema,
  postResponseSchema,
} from "@/app/api/requests/types";

const errorResponseSchema = z.strictObject({
  error: z.enum(["Invalid request", "Unsupported media type"]),
  issues: z
    .array(z.strictObject({ path: z.string(), message: z.string() }))
    .min(1),
});

const url = "http://localhost/api/requests";

function post(body: unknown, contentType = "application/json") {
  return POST(
    new Request(url, {
      method: "POST",
      headers: { "content-type": contentType },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

const valid = {
  title: "  Refund for order 4411 ",
  team: "Finance",
};

beforeEach(async () => {
  await query("delete from requests");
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

  it.each(["text/plain", "application/x-www-form-urlencoded", ""])(
    "rejects Content-Type %j with status 415 and stores nothing",
    async (contentType) => {
      const response = await post(valid, contentType);
      expect(response.status).toBe(415);
      const body = errorResponseSchema.parse(await response.json());
      expect(body.error).toBe("Unsupported media type");
      const list = getResponseSchema.parse(
        await (await GET(new Request(url))).json(),
      );
      expect(list.requests).toEqual([]);
    },
  );

  it("accepts a JSON Content-Type with a charset", async () => {
    const response = await post(valid, "application/json; charset=utf-8");
    expect(response.status).toBe(201);
    postResponseSchema.parse(await response.json());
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

  it("returns 50 requests when no limit is given", async () => {
    for (let i = 1; i <= 51; i++) await post({ ...valid, title: `R${i}` });

    for (const query of ["", "?limit=", "?limit=%20"]) {
      const response = await GET(new Request(`${url}${query}`));
      expect(response.status).toBe(200);
      const body = getResponseSchema.parse(await response.json());
      expect(body.requests).toHaveLength(50);
      expect(body.requests[0].title).toBe("R51");
    }
  });

  it.each(["0", "101", "2.5", "abc", "0x10", "1e1", "-1", " 5"])(
    "rejects limit=%s with status 400",
    async (limit) => {
      const response = await GET(new Request(`${url}?limit=${limit}`));
      expect(response.status).toBe(400);
      errorResponseSchema.parse(await response.json());
    },
  );
});
