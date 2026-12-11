import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PriorityBadge, StatusBadge } from "@/components/request-badges";
import { PRIORITIES, STATUSES } from "@/lib/request-model";

describe("PriorityBadge", () => {
  it.each(PRIORITIES)("shows %s as a badge", (priority) => {
    const markup = renderToStaticMarkup(<PriorityBadge priority={priority} />);
    expect(markup).toContain('data-slot="badge"');
    expect(markup).toContain(`>${priority}</span>`);
  });

  it("marks High in the destructive colour", () => {
    expect(renderToStaticMarkup(<PriorityBadge priority="High" />)).toContain(
      "text-destructive",
    );
    expect(
      renderToStaticMarkup(<PriorityBadge priority="Normal" />),
    ).not.toContain("text-destructive");
  });
});

describe("StatusBadge", () => {
  it.each(STATUSES)("shows %s as a badge", (status) => {
    const markup = renderToStaticMarkup(<StatusBadge status={status} />);
    expect(markup).toContain('data-slot="badge"');
    expect(markup).toContain(`>${status}</span>`);
  });
});
