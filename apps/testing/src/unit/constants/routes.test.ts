import { routes } from "@tbe/constants";
import { describe, expect, it } from "vitest";

describe("routes constants", () => {
  it("points the DevRel portal at the live contributor app", () => {
    expect(routes.devRels).toBe("https://contributor.theboringeducation.com/");
  });

  it("does not reference the retired devrel subdomain", () => {
    expect(routes.devRels).not.toContain("devrel.theboringeducation.com");
  });
});
