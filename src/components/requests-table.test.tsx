import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RequestsTable } from "@/components/requests-table";
import type { WorkRequest } from "@/lib/requests";

const request = (title: string, priority: WorkRequest["priority"]) => ({
  id: title,
  title,
  details: "",
  team: "Finance" as const,
  priority,
  status: "Open" as const,
  createdAt: new Date(),
});

describe("RequestsTable", () => {
  const markup = renderToStaticMarkup(
    <RequestsTable
      requests={[request("Refund for order 4411", "High"), request("B", "Low")]}
    />,
  );

  it("has a column per field", () => {
    for (const heading of ["Request", "Team", "Priority", "Status"]) {
      expect(markup).toMatch(new RegExp(`<th[^>]*>${heading}</th>`));
    }
  });

  it("renders a row per request, in the order given", () => {
    expect(markup.match(/<tr/g)).toHaveLength(3);
    expect(markup.indexOf("Refund for order 4411")).toBeLessThan(
      markup.indexOf(">B</a>"),
    );
  });

  it("links each title to its detail page", () => {
    expect(markup).toMatch(
      /<a [^>]*href="\/requests\/Refund%20for%20order%204411"[^>]*>Refund for order 4411<\/a>/,
    );
    expect(markup).toMatch(/<a [^>]*href="\/requests\/B"[^>]*>B<\/a>/);
  });

  it("shows team, and priority and status as badges", () => {
    expect(markup).toContain(">Finance</td>");
    expect(markup).toMatch(/data-slot="badge"[^>]*>High</);
    expect(markup).toMatch(/data-slot="badge"[^>]*>Open</);
  });
});
