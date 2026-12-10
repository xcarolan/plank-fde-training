import { beforeEach, describe, expect, it } from "vitest";
import { submitRequest } from "@/app/requests/actions";
import { listRequests } from "@/lib/requests";

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

beforeEach(() => {
  delete (globalThis as { __workbotRequests?: unknown }).__workbotRequests;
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
      team: "Marketing",
    });
    expect(listRequests()).toEqual([]);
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
      digest: expect.stringContaining("/requests"),
    });
    expect(listRequests()).toMatchObject([
      {
        title: "Guest wifi password rotation",
        team: "Support",
        priority: "Normal",
        status: "Open",
      },
    ]);
  });
});
