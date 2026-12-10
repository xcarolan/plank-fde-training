import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { RequestForm } from "@/components/request-form";

describe("RequestForm", () => {
  let markup: string;

  beforeAll(() => {
    markup = renderToStaticMarkup(
      <RequestForm
        teams={["Operations", "Support"]}
        priorities={["Low", "Normal", "High"]}
        defaultPriority="Normal"
      />,
    );
  });

  it("has a labelled field for each part of the request", () => {
    for (const name of ["title", "details", "team", "priority"]) {
      expect(markup).toContain(`name="${name}"`);
      expect(markup).toMatch(new RegExp(`<label[^>]*for="${name}"`));
    }
    expect(markup).toContain("<textarea");
  });

  it("fills the selects from the lists it is given", () => {
    for (const option of ["Operations", "Support", "Low", "Normal", "High"]) {
      expect(markup).toContain(`<option`);
      expect(markup).toContain(`value="${option}"`);
    }
  });

  it("preselects the first team and the default priority", () => {
    expect(markup).toMatch(/<option[^>]*value="Operations"[^>]*selected/);
    expect(markup).toMatch(/<option[^>]*value="Normal"[^>]*selected/);
  });

  it("shows no errors before the form is submitted", () => {
    expect(markup).not.toContain('aria-invalid="true"');
    expect(markup).not.toContain("-error");
  });
});
