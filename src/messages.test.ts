import { describe, expect, it } from "vitest";
import {
  isSetupForUser,
  parseExtensionMessage,
  parsePageMessage,
} from "./messages";

const session = { access_token: "a", refresh_token: "r", user: { id: "u" } };

describe("parsePageMessage", () => {
  it("accepts a login message from the web app", () => {
    expect(
      parsePageMessage({
        type: "NOTIONARY_AUTH_SUCCESS",
        session,
        hasNotionSetup: false,
      })
    ).toEqual({ type: "AUTH_SUCCESS", session, hasNotionSetup: false });
  });

  // 웹앱이 URL의 세션을 그대로 넘기는 경로는 hasNotionSetup을 보내지 않습니다.
  it("rejects a login message without hasNotionSetup", () => {
    expect(
      parsePageMessage({ type: "NOTIONARY_AUTH_SUCCESS", session })
    ).toBeNull();
  });

  it.each([
    null,
    "text",
    { source: 1 },
    { type: "NOTIONARY_AUTH_SUCCESS", session: {}, hasNotionSetup: true },
    {
      type: "NOTIONARY_AUTH_SUCCESS",
      session: { ...session, refresh_token: "" },
      hasNotionSetup: true,
    },
    { type: "AUTH_SUCCESS", session, hasNotionSetup: true },
  ])("rejects %j", (data) => {
    expect(parsePageMessage(data)).toBeNull();
  });

  it("accepts setup complete", () => {
    expect(
      parsePageMessage({ type: "NOTIONARY_NOTION_SETUP_COMPLETE" })
    ).toEqual({ type: "NOTION_SETUP_COMPLETE" });
  });
});

describe("setup complete userId", () => {
  it("is kept through both checks", () => {
    const relayed = parsePageMessage({
      type: "NOTIONARY_NOTION_SETUP_COMPLETE",
      userId: "u",
    });
    expect(parseExtensionMessage(relayed)).toEqual({
      type: "NOTION_SETUP_COMPLETE",
      userId: "u",
    });
  });

  it.each(["", 1, null])("rejects userId %j", (userId) => {
    expect(
      parsePageMessage({ type: "NOTIONARY_NOTION_SETUP_COMPLETE", userId })
    ).toBeNull();
  });

  it("applies only to the signed-in user, or when absent", () => {
    expect(isSetupForUser("u", "u")).toBe(true);
    expect(isSetupForUser(undefined, "u")).toBe(true);
    expect(isSetupForUser("other", "u")).toBe(false);
  });
});

describe("parseExtensionMessage", () => {
  it("validates the relayed message again", () => {
    expect(
      parseExtensionMessage({
        type: "AUTH_SUCCESS",
        session,
        hasNotionSetup: true,
      })
    ).not.toBeNull();
    expect(
      parseExtensionMessage({ type: "AUTH_SUCCESS", session: null })
    ).toBeNull();
  });
});
