// src/lib/supabase.ts
// 팝업과 background가 함께 쓰는 Supabase 클라이언트.
// supabase-js 전체는 window가 없으면 require("ws")를 실행해 서비스 워커가 죽으므로
// 필요한 auth와 functions 클라이언트만 사용합니다.
// 세션은 chrome.storage.local 한 곳에만 저장되고, 갱신된 토큰도 여기에 다시 쓰입니다.
import { AuthClient, navigatorLock, User } from "@supabase/auth-js";
import { FunctionsClient } from "@supabase/functions-js";
import {
  AUTH_STORAGE_KEY,
  REQUEST_TIMEOUT_MS,
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from "../config";

const storage = {
  getItem: async (key: string): Promise<string | null> =>
    ((await chrome.storage.local.get(key))[key] as string | undefined) ?? null,
  setItem: (key: string, value: string) =>
    chrome.storage.local.set({ [key]: value }),
  removeItem: (key: string) => chrome.storage.local.remove(key),
};

const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, {
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

export const auth = new AuthClient({
  url: `${SUPABASE_URL}/auth/v1`,
  headers: {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  },
  storage,
  storageKey: AUTH_STORAGE_KEY,
  detectSessionInUrl: false,
  // 자동 갱신은 팝업에서만 합니다. 서비스 워커에는 document가 없습니다.
  autoRefreshToken: typeof document !== "undefined",
  // 팝업, 탭, 서비스 워커가 동시에 refresh token을 쓰지 않도록 합니다.
  lock: navigatorLock,
  fetch: fetchWithTimeout,
});

export const functions = new FunctionsClient(`${SUPABASE_URL}/functions/v1`, {
  headers: { apikey: SUPABASE_ANON_KEY },
  customFetch: fetchWithTimeout,
});

/** 네트워크를 기다리지 않고 저장된 세션의 사용자를 읽습니다. */
export async function readStoredUser(): Promise<User | null> {
  const raw = await storage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    return (JSON.parse(raw) as { user?: User }).user ?? null;
  } catch {
    return null;
  }
}

/** 로그아웃. 서버 요청이 실패하거나 늦어도 로컬 세션은 지웁니다. */
export async function signOut() {
  try {
    await Promise.race([
      // local: 웹앱과 다른 기기의 로그인은 유지
      auth.signOut({ scope: "local" }),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
  } catch (error) {
    console.error("Sign out failed:", error);
  } finally {
    await chrome.storage.local.remove([AUTH_STORAGE_KEY, "notionSetup"]);
  }
}
