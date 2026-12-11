import { describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import * as db from "@/lib/db";

// connection() needs a running Next.js request.
vi.mock("next/server", () => ({ connection: async () => {} }));

describe("GET /api/health", () => {
  it("returns 200 and names the database when it answers", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      database: "memory",
    });
  });

  it("returns 503 without error details when the database is down", async () => {
    vi.spyOn(db, "query").mockRejectedValueOnce(
      new Error("password authentication failed for user admin"),
    );
    vi.spyOn(console, "error").mockImplementationOnce(() => {});

    const response = await GET();
    expect(response.status).toBe(503);
    const text = JSON.stringify(await response.json());
    expect(text).toContain('"status":"error"');
    expect(text).not.toContain("password");
  });
});
