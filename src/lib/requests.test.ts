import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { query } from "@/lib/db";
import {
  countRequestsByStatus,
  createRequest,
  getRequest,
  listRequests,
  requestSchema,
  STATUS_TRANSITIONS,
  STATUSES,
  updateRequestStatus,
  type WorkRequest,
} from "@/lib/requests";

const valid = {
  title: "Badge printer out of labels",
  details: "The printer at reception has run out.",
  team: "Operations",
  priority: "High",
};

beforeEach(async () => {
  // Tests run against an in-memory PGlite database; start each one empty.
  await query("TRUNCATE requests");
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

  it("stores the default priority and empty details", async () => {
    const request = await createRequest({
      title: "Guest wifi",
      team: "Support",
    });
    expect(request).toMatchObject({ priority: "Normal", details: "" });
  });

  it("throws on invalid input and stores nothing", async () => {
    await expect(createRequest({ ...valid, title: "" })).rejects.toThrow(
      ZodError,
    );
    expect(await listRequests()).toEqual([]);
  });

  it("stores text that looks like SQL as plain text", async () => {
    const title = "'); DROP TABLE requests; --";
    const { id } = await createRequest({ ...valid, title });
    expect((await getRequest(id))?.title).toBe(title);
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
    const ids: string[] = [];
    for (const title of ["A", "B", "C", "D"])
      ids.push((await createRequest({ ...valid, title })).id);
    await updateRequestStatus(ids[0], "In Progress");
    await updateRequestStatus(ids[1], "Done");

    expect(await countRequestsByStatus()).toEqual({
      Open: 2,
      "In Progress": 1,
      Done: 1,
    });
  });
});

describe("getRequest", () => {
  it("finds a request by id", async () => {
    await createRequest({ ...valid, title: "Other" });
    const created = await createRequest(valid);
    expect(await getRequest(created.id)).toEqual(created);
  });

  it("returns undefined for an unknown id", async () => {
    await createRequest(valid);
    expect(await getRequest("no-such-id")).toBeUndefined();
  });
});

describe("STATUS_TRANSITIONS", () => {
  it("never moves a request to the status it already has", () => {
    for (const status of STATUSES) {
      expect(STATUS_TRANSITIONS[status]).not.toContain(status);
    }
  });

  it("lets every status be reached from another", () => {
    const reachable = new Set(Object.values(STATUS_TRANSITIONS).flat());
    expect([...reachable].sort()).toEqual([...STATUSES].sort());
  });
});

describe("updateRequestStatus", () => {
  it("moves a request along an allowed transition", async () => {
    const { id } = await createRequest(valid);
    expect((await updateRequestStatus(id, "In Progress"))?.status).toBe(
      "In Progress",
    );
    expect((await updateRequestStatus(id, "Done"))?.status).toBe("Done");
    expect((await updateRequestStatus(id, "Open"))?.status).toBe("Open");
    expect((await getRequest(id))?.status).toBe("Open");
  });

  it("refuses a move the current status doesn't allow", async () => {
    const { id } = await createRequest(valid);
    await updateRequestStatus(id, "Done");
    expect(await updateRequestStatus(id, "In Progress")).toBeUndefined();
    expect(await updateRequestStatus(id, "Done")).toBeUndefined();
    expect((await getRequest(id))?.status).toBe("Done");
  });

  it("returns undefined for an unknown id", async () => {
    expect(await updateRequestStatus("no-such-id", "Done")).toBeUndefined();
  });

  it("only moves the request it is given", async () => {
    const { id } = await createRequest(valid);
    const other = await createRequest({ ...valid, title: "Other" });
    await updateRequestStatus(id, "Done");
    expect((await getRequest(other.id))?.status).toBe("Open");
  });
});

describe("listRequests filters", () => {
  async function seed() {
    await createRequest({ ...valid, title: "A", team: "Support" });
    await createRequest({ ...valid, title: "B", team: "Finance" });
    const c = await createRequest({ ...valid, title: "C", team: "Support" });
    await updateRequestStatus(c.id, "Done");
  }

  const titles = (requests: WorkRequest[]) => requests.map((r) => r.title);

  it("filters by team, newest first", async () => {
    await seed();
    expect(titles(await listRequests({ team: "Support" }))).toEqual(["C", "A"]);
  });

  it("filters by status", async () => {
    await seed();
    expect(titles(await listRequests({ status: "Open" }))).toEqual(["B", "A"]);
  });

  it("combines team and status", async () => {
    await seed();
    expect(
      titles(await listRequests({ team: "Support", status: "Done" })),
    ).toEqual(["C"]);
    expect(await listRequests({ team: "Finance", status: "Done" })).toEqual([]);
  });

  it("applies the limit after filtering", async () => {
    await seed();
    expect(titles(await listRequests({ team: "Support", limit: 1 }))).toEqual([
      "C",
    ]);
  });
});
