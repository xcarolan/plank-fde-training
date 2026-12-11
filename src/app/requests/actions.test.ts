import { refresh, revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { query } from "@/lib/db";
import { changeStatus, submitRequest } from "@/app/requests/actions";
import { createRequest, getRequest, listRequests } from "@/lib/requests";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

// These need a running Next.js request; record the calls instead.
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));

beforeEach(async () => {
  vi.mocked(revalidatePath).mockClear();
  vi.mocked(refresh).mockClear();
  await query("delete from requests");
});

describe("submitRequest", () => {
  it("returns field errors and the submitted values when input is invalid", async () => {
    const state = await submitRequest(
      {},
      form({ title: "  ", details: "Some detail", team: "Marketing" }),
    );
    expect(state.errors).toEqual({
      title: ["Enter a title"],
      team: ["Choose a team"],
    });
    expect(state.values).toEqual({
      title: "  ",
      details: "Some detail",
      team: undefined,
      priority: undefined,
    });
    expect(await listRequests()).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("echoes values back no longer than the schema allows", async () => {
    const state = await submitRequest(
      {},
      form({
        title: "x".repeat(5000),
        details: "y".repeat(50_000),
        team: "Support",
        priority: "High",
      }),
    );
    expect(state.values?.title).toHaveLength(120);
    expect(state.values?.details).toHaveLength(2000);
    expect(state.values).toMatchObject({ team: "Support", priority: "High" });
  });

  it("stores the request and redirects to the list when input is valid", async () => {
    await expect(
      submitRequest(
        {},
        form({
          title: " Guest wifi password rotation ",
          details: "",
          team: "Support",
          priority: "",
        }),
      ),
    ).rejects.toMatchObject({
      digest: expect.stringMatching(/;\/requests;/),
    });
    expect(revalidatePath).toHaveBeenCalledWith("/requests");
    expect(await listRequests()).toMatchObject([
      {
        title: "Guest wifi password rotation",
        team: "Support",
        priority: "Normal",
        status: "Open",
      },
    ]);
  });
});

describe("changeStatus", () => {
  const newRequest = () =>
    createRequest({ title: "Badge printer", team: "Operations" });

  it("moves the request and refreshes the page", async () => {
    const { id } = await newRequest();
    await changeStatus(id, "In Progress");
    expect((await getRequest(id))?.status).toBe("In Progress");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("leaves the request alone for a move that isn't allowed", async () => {
    const { id } = await newRequest();
    await changeStatus(id, "Done");
    await changeStatus(id, "In Progress");
    expect((await getRequest(id))?.status).toBe("Done");
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["an unknown status", "Archived"],
    ["a non-string status", 42],
  ])("ignores %s and still refreshes", async (_label, status) => {
    const { id } = await newRequest();
    await changeStatus(id, status);
    expect((await getRequest(id))?.status).toBe("Open");
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("ignores a missing id and still refreshes", async () => {
    await newRequest();
    await changeStatus(undefined, "Done");
    expect((await listRequests())[0].status).toBe("Open");
    expect(refresh).toHaveBeenCalledOnce();
  });
});
