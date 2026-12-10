import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";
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

beforeEach(() => {
  // Start each test with an empty in-memory list.
  delete (globalThis as { __workbotRequests?: unknown }).__workbotRequests;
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
  it("stores a trimmed, Open request with an id and timestamp", () => {
    const request = createRequest({ ...valid, title: "  Badge printer  " });
    expect(request).toMatchObject({
      title: "Badge printer",
      team: "Operations",
      priority: "High",
      status: "Open",
    });
    expect(request.id).toEqual(expect.any(String));
    expect(request.createdAt).toBeInstanceOf(Date);
    expect(listRequests()).toEqual([request]);
  });

  it("throws on invalid input and stores nothing", () => {
    expect(() => createRequest({ ...valid, title: "" })).toThrow(ZodError);
    expect(listRequests()).toEqual([]);
  });
});

describe("listRequests", () => {
  it("returns requests newest first", () => {
    const first = createRequest({ ...valid, title: "First" });
    const second = createRequest({ ...valid, title: "Second" });
    expect(listRequests().map((r) => r.id)).toEqual([second.id, first.id]);
  });

  it("returns at most `limit` requests, newest first", () => {
    const ids = ["A", "B", "C"].map(
      (title) => createRequest({ ...valid, title }).id,
    );
    expect(listRequests({ limit: 2 }).map((r) => r.id)).toEqual([
      ids[2],
      ids[1],
    ]);
    expect(listRequests({ limit: 10 })).toHaveLength(3);
    expect(listRequests({ limit: 0 })).toEqual([]);
  });

  it("returns a copy that callers cannot use to change the list", () => {
    createRequest(valid);
    listRequests().pop();
    expect(listRequests()).toHaveLength(1);
  });

  it("returns request copies that callers cannot use to change the store", () => {
    const created = createRequest(valid);
    created.status = "Done";
    const listed = listRequests()[0];
    listed.title = "Changed";
    listed.createdAt.setFullYear(2000);
    expect(listRequests()[0]).toMatchObject({
      status: "Open",
      title: valid.title,
    });
    expect(listRequests()[0].createdAt.getFullYear()).not.toBe(2000);
  });

  it("shares one list across module instances via globalThis", async () => {
    createRequest(valid);
    vi.resetModules();
    const fresh = await import("@/lib/requests");
    expect(fresh.listRequests()).toHaveLength(1);
  });
});

describe("countRequestsByStatus", () => {
  it("counts zero for every status when there are no requests", () => {
    expect(countRequestsByStatus()).toEqual({
      Open: 0,
      "In Progress": 0,
      Done: 0,
    });
  });

  it("counts each status", () => {
    for (const title of ["A", "B", "C", "D"])
      createRequest({ ...valid, title });
    // Nothing changes status yet, so set two directly in the store.
    const stored = (globalThis as { __workbotRequests?: WorkRequest[] })
      .__workbotRequests!;
    stored[0].status = "In Progress";
    stored[1].status = "Done";

    expect(countRequestsByStatus()).toEqual({
      Open: 2,
      "In Progress": 1,
      Done: 1,
    });
  });
});

describe("getRequest", () => {
  it("finds a request by id", () => {
    createRequest({ ...valid, title: "Other" });
    const created = createRequest(valid);
    expect(getRequest(created.id)).toEqual(created);
  });

  it("returns undefined for an unknown id", () => {
    createRequest(valid);
    expect(getRequest("no-such-id")).toBeUndefined();
  });

  it("returns a copy that callers cannot use to change the store", () => {
    const { id } = createRequest(valid);
    getRequest(id)!.status = "Done";
    expect(getRequest(id)?.status).toBe("Open");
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
  it("moves a request along an allowed transition", () => {
    const { id } = createRequest(valid);
    expect(updateRequestStatus(id, "In Progress")?.status).toBe("In Progress");
    expect(updateRequestStatus(id, "Done")?.status).toBe("Done");
    expect(updateRequestStatus(id, "Open")?.status).toBe("Open");
    expect(getRequest(id)?.status).toBe("Open");
  });

  it("refuses a move the current status doesn't allow", () => {
    const { id } = createRequest(valid);
    updateRequestStatus(id, "Done");
    expect(updateRequestStatus(id, "In Progress")).toBeUndefined();
    expect(updateRequestStatus(id, "Done")).toBeUndefined();
    expect(getRequest(id)?.status).toBe("Done");
  });

  it("returns undefined for an unknown id", () => {
    expect(updateRequestStatus("no-such-id", "Done")).toBeUndefined();
  });

  it("returns a copy that callers cannot use to change the store", () => {
    const { id } = createRequest(valid);
    updateRequestStatus(id, "In Progress")!.status = "Open";
    expect(getRequest(id)?.status).toBe("In Progress");
  });
});

describe("listRequests filters", () => {
  function seed() {
    const a = createRequest({ ...valid, title: "A", team: "Support" });
    const b = createRequest({ ...valid, title: "B", team: "Finance" });
    const c = createRequest({ ...valid, title: "C", team: "Support" });
    updateRequestStatus(c.id, "Done");
    return { a, b, c };
  }

  const titles = (requests: WorkRequest[]) => requests.map((r) => r.title);

  it("filters by team, newest first", () => {
    seed();
    expect(titles(listRequests({ team: "Support" }))).toEqual(["C", "A"]);
  });

  it("filters by status", () => {
    seed();
    expect(titles(listRequests({ status: "Open" }))).toEqual(["B", "A"]);
  });

  it("combines team and status", () => {
    seed();
    expect(titles(listRequests({ team: "Support", status: "Done" }))).toEqual([
      "C",
    ]);
    expect(listRequests({ team: "Finance", status: "Done" })).toEqual([]);
  });

  it("applies the limit after filtering", () => {
    seed();
    expect(titles(listRequests({ team: "Support", limit: 1 }))).toEqual(["C"]);
  });
});
