import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import Error from "@/app/error";

describe("error page", () => {
  it("says what happened and offers a retry button", () => {
    const html = renderToStaticMarkup(
      <Error error={new globalThis.Error("boom")} retry={() => {}} />,
    );
    expect(html).toContain("Something went wrong");
    expect(html).toContain("Try again");
    expect(html).not.toContain("boom");
  });
});
