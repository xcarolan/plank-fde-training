import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { databaseIsUp } from "@/lib/db";

// connection() needs a running Next.js request.
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));
vi.mock("@/lib/db", () => ({ databaseIsUp: vi.fn() }));

beforeEach(() => vi.mocked(databaseIsUp).mockReset());

describe("GET /api/health", () => {
  it("returns 200 when the database answers", async () => {
    vi.mocked(databaseIsUp).mockResolvedValue(true);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      database: "ok",
      commit: expect.any(String),
    });
  });

  it("returns 503 when the database is down, without the error details", async () => {
    vi.mocked(databaseIsUp).mockResolvedValue(false);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      status: "error",
      database: "unreachable",
      commit: expect.any(String),
    });
  });
});
