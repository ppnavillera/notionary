import { beforeEach, describe, expect, it, vi } from "vitest";
import { AUTH_STORAGE_KEY } from "../config";
import { adoptSession } from "./supabase";

const store = new Map<string, unknown>();
const fetchMock = vi.fn<typeof fetch>();

vi.stubGlobal("chrome", {
  storage: {
    local: {
      get: (key: string) => Promise.resolve({ [key]: store.get(key) }),
      set: (items: Record<string, unknown>) => {
        for (const [key, value] of Object.entries(items)) store.set(key, value);
        return Promise.resolve();
      },
      remove: (key: string) => Promise.resolve(store.delete(key)),
    },
  },
});
vi.stubGlobal("navigator", {
  locks: {
    request: (_name: string, _options: unknown, fn: (l: object) => unknown) =>
      Promise.resolve(fn({})),
  },
});
vi.stubGlobal("fetch", fetchMock);

const now = () => Math.floor(Date.now() / 1000);
const part = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const jwt = (exp: number) =>
  `${part({ alg: "HS256" })}.${part({ exp })}.${part({})}`;
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const stored = JSON.stringify({
  access_token: jwt(now() + 3600),
  refresh_token: "good",
  expires_at: now() + 3600,
  user: { id: "u1" },
});

beforeEach(() => {
  store.clear();
  store.set(AUTH_STORAGE_KEY, stored);
  fetchMock.mockReset();
});

describe("adoptSession", () => {
  it.each([
    ["an expired session", -60, 400, "refresh_token_not_found"],
    ["a revoked session", 3600, 403, "session_not_found"],
  ])("keeps the stored login on %s", async (_, age, status, code) => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(reply(status, { error_code: code, msg: code }))
    );
    const beforeSave = vi.fn(() => Promise.resolve());
    await expect(
      adoptSession(
        { access_token: jwt(now() + age), refresh_token: "bad" },
        beforeSave
      )
    ).rejects.toThrow();
    expect(beforeSave).not.toHaveBeenCalled();
    expect(store.get(AUTH_STORAGE_KEY)).toBe(stored);
  });

  it("stores a verified session", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(reply(200, { id: "u2" })));
    const access_token = jwt(now() + 3600);
    let atBeforeSave: unknown;
    await adoptSession({ access_token, refresh_token: "new" }, () => {
      atBeforeSave = store.get(AUTH_STORAGE_KEY);
      return Promise.resolve();
    });
    // 새 세션을 저장하기 전에 실행됩니다.
    expect(atBeforeSave).toBe(stored);
    expect(JSON.parse(store.get(AUTH_STORAGE_KEY) as string)).toMatchObject({
      access_token,
      refresh_token: "new",
      user: { id: "u2" },
    });
  });
});
