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
      team: undefined,
      priority: undefined,
    });
    expect(listRequests()).toEqual([]);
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
