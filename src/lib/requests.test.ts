import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { query } from "@/lib/db";
import {
  countRequestsByStatus,
  createRequest,
  listRequests,
  requestSchema,
} from "@/lib/requests";

const valid = {
  title: "Badge printer out of labels",
  details: "The printer at reception has run out.",
  team: "Operations",
  priority: "High",
};

beforeEach(async () => {
  // Start each test with no requests.
  await query("delete from requests");
});

describe("requestSchema", () => {
  it("trims the title and details", () => {
    const parsed = requestSchema.parse({
      ...valid,
      title: "  Refund for order 4411  ",
      details: "\n  Customer was charged twice. \t",
    });
    expect(parsed.title).toBe("Refund for order 4411");
    expect(parsed.details).toBe("Customer was charged twice.");
  });

  it("defaults priority to Normal and details to empty", () => {
    const parsed = requestSchema.parse({
      title: "Guest wifi",
      team: "Support",
    });
    expect(parsed.priority).toBe("Normal");
    expect(parsed.details).toBe("");
  });

  it("treats blank and null priority and details as missing", () => {
    for (const blank of ["", null]) {
      const parsed = requestSchema.parse({
        title: "Guest wifi",
        team: "Support",
        priority: blank,
        details: blank,
      });
      expect(parsed.priority).toBe("Normal");
      expect(parsed.details).toBe("");
    }
  });

  it("rejects a title that is only whitespace", () => {
    const result = requestSchema.safeParse({ ...valid, title: "   " });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.title).toEqual([
      "Enter a title",
    ]);
  });

  it("rejects an unknown team and priority", () => {
    const result = requestSchema.safeParse({
      ...valid,
      team: "Marketing",
      priority: "Urgent",
    });
    expect(result.error?.flatten().fieldErrors).toMatchObject({
      team: ["Choose a team"],
      priority: ["Choose a priority"],
    });
  });

  it("rejects a missing team", () => {
    const result = requestSchema.safeParse({ ...valid, team: undefined });
    expect(result.error?.flatten().fieldErrors.team).toEqual(["Choose a team"]);
  });
});

describe("createRequest", () => {
  it("stores a trimmed, Open request with an id and timestamp", async () => {
    const request = await createRequest({
      ...valid,
      title: "  Badge printer  ",
    });
    expect(request).toMatchObject({
      title: "Badge printer",
      team: "Operations",
      priority: "High",
      status: "Open",
    });
    expect(request.id).toEqual(expect.any(String));
    expect(request.createdAt).toBeInstanceOf(Date);
    expect(await listRequests()).toEqual([request]);
  });

  it("throws on invalid input and stores nothing", async () => {
    await expect(createRequest({ ...valid, title: "" })).rejects.toThrow(
      ZodError,
    );
    expect(await listRequests()).toEqual([]);
  });

  it("keeps quotes and SQL text in a title as plain text", async () => {
    const title = "Robert'); drop table requests;--";
    await createRequest({ ...valid, title });
    expect(await listRequests()).toMatchObject([{ title }]);
  });
});

describe("listRequests", () => {
  it("returns requests newest first", async () => {
    const first = await createRequest({ ...valid, title: "First" });
    const second = await createRequest({ ...valid, title: "Second" });
    expect((await listRequests()).map((r) => r.id)).toEqual([
      second.id,
      first.id,
    ]);
  });

  it("returns at most `limit` requests, newest first", async () => {
    const ids: string[] = [];
    for (const title of ["A", "B", "C"])
      ids.push((await createRequest({ ...valid, title })).id);
    expect((await listRequests({ limit: 2 })).map((r) => r.id)).toEqual([
      ids[2],
      ids[1],
    ]);
    expect(await listRequests({ limit: 10 })).toHaveLength(3);
    expect(await listRequests({ limit: 0 })).toEqual([]);
  });
});

describe("countRequestsByStatus", () => {
  it("counts zero for every status when there are no requests", async () => {
    expect(await countRequestsByStatus()).toEqual({
      Open: 0,
      "In Progress": 0,
      Done: 0,
    });
  });

  it("counts each status", async () => {
    for (const title of ["A", "B", "C", "D"])
      await createRequest({ ...valid, title });
    // Nothing changes status yet, so set two directly in the database.
    await query("update requests set status = $1 where title = $2", [
      "In Progress",
      "A",
    ]);
    await query("update requests set status = $1 where title = $2", [
      "Done",
      "B",
    ]);

    expect(await countRequestsByStatus()).toEqual({
      Open: 2,
      "In Progress": 1,
      Done: 1,
    });
  });
});
