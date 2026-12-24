import { describe, expect, it } from "vitest";
import { AUTH_STORAGE_KEY } from "./config";
import { resolveGate } from "./gate";

describe("resolveGate", () => {
  it("asks for login without a session, even if setup was recorded", () => {
    expect(resolveGate({ notionSetup: true })).toBe("login");
  });

  it("asks for setup until Notion is connected", () => {
    expect(resolveGate({ [AUTH_STORAGE_KEY]: "{}" })).toBe("setup");
    expect(
      resolveGate({ [AUTH_STORAGE_KEY]: "{}", notionSetup: false })
    ).toBe("setup");
  });

  it("opens the popup when both are ready", () => {
    expect(resolveGate({ [AUTH_STORAGE_KEY]: "{}", notionSetup: true })).toBe(
      "popup"
    );
  });
});
