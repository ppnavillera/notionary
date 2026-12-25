import { FunctionsFetchError, FunctionsHttpError } from "@supabase/functions-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError, needsNotionReconnect, searchErrorTitle } from "../types";
import { getDefinition, saveToNotion, toAppError } from "./api";
import { auth, functions } from "./supabase";

vi.mock("./supabase", () => ({
  auth: { getSession: vi.fn() },
  functions: { invoke: vi.fn() },
}));

const session = { access_token: "token", user: { id: "u1" } };
const result = {
  word: "a",
  pronunciation: "",
  definition1: "b",
  definition2: null,
  example: "",
  synonyms: null,
  antonyms: null,
};

const httpError = (status: number, body: unknown) =>
  new FunctionsHttpError(new Response(JSON.stringify(body), { status }));

beforeEach(() => {
  vi.mocked(auth.getSession).mockResolvedValue({
    data: { session },
    error: null,
  } as never);
  vi.mocked(functions.invoke).mockReset();
});

describe("toAppError", () => {
  it("shows the server's message and status", async () => {
    const error = await toAppError(
      httpError(400, { error: "Page not found" }),
      "save"
    );
    expect(error).toMatchObject({ message: "Page not found", status: 400 });
  });

  it("handles gateway errors", async () => {
    expect(
      await toAppError(httpError(401, { msg: "Invalid JWT" }), "search")
    ).toMatchObject({ message: "Invalid JWT", status: 401 });
  });

  const timeout = new DOMException("timed out", "TimeoutError");
  const offline = new TypeError("Failed to fetch");

  it.each([
    ["timeout", new FunctionsFetchError(timeout)],
    ["timeout", timeout],
    ["network", new FunctionsFetchError(offline)],
  ])("warns about a possible duplicate only for saves (%s)", async (kind, e) => {
    const save = await toAppError(e, "save");
    const search = await toAppError(e, "search");
    expect(save.kind).toBe(kind);
    expect(save.message).toContain("may already be saved");
    expect(search.message).not.toContain("saved");
    expect(searchErrorTitle(search)).not.toBe("Could not find that word");
  });
});

describe("needsNotionReconnect", () => {
  it.each([
    [new AppError("Page not found", 400), true],
    [new AppError("User Notion configuration not found", 404), true],
    [new AppError("Please reconnect Notion.", 502), true],
    [new AppError("Please log in again.", 401), false],
    [new AppError("Notion is busy.", 429), false],
    [new AppError("Network error.", undefined, "network"), false],
  ])("%s -> %s", (error, expected) => {
    expect(needsNotionReconnect(error)).toBe(expected);
  });
});

describe("requests", () => {
  it("does not call a function without a session", async () => {
    vi.mocked(auth.getSession).mockResolvedValue({
      data: { session: null },
      error: null,
    });
    await expect(getDefinition("a")).rejects.toMatchObject({ status: 401 });
    expect(functions.invoke).not.toHaveBeenCalled();
  });

  it("saves with the user's own token", async () => {
    vi.mocked(functions.invoke).mockResolvedValue({
      data: { data: { url: "https://notion.so/x" } },
      error: null,
    });
    await expect(saveToNotion(result)).resolves.toBe("https://notion.so/x");
    expect(functions.invoke).toHaveBeenCalledWith("notion", {
      body: { data: result, userId: "u1" },
      headers: { Authorization: "Bearer token" },
    });
  });

  it("throws when saving fails", async () => {
    vi.mocked(functions.invoke).mockResolvedValue({
      data: null,
      error: httpError(400, { error: "nope" }),
    });
    await expect(saveToNotion(result)).rejects.toThrow("nope");
  });

  it("reports a save without a link as saved", async () => {
    vi.mocked(functions.invoke).mockResolvedValue({ data: {}, error: null });
    await expect(saveToNotion(result)).resolves.toBeNull();
  });
});
