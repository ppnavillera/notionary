// src/lib/api.ts
import { Session } from "@supabase/auth-js";
import {
  FunctionsFetchError,
  FunctionsHttpError,
} from "@supabase/functions-js";
import { AppError, parseResult, Result } from "../types";
import { auth, functions } from "./supabase";

// 세션이 없으면 요청하지 않습니다. invoke는 세션이 없을 때 anon key를 보냅니다.
async function requireSession(): Promise<Session> {
  const { data, error } = await auth.getSession();
  if (data.session) return data.session;
  if (error?.name === "AuthRetryableFetchError") {
    throw new AppError(
      "Network error. Check your connection.",
      undefined,
      "network"
    );
  }
  throw new AppError("Your session has ended. Please log in again.", 401);
}

// Edge Function은 { error }, Supabase 게이트웨이는 { msg } 또는 { message }로 알려줍니다.
export async function toAppError(
  error: unknown,
  operation: "search" | "save"
): Promise<AppError> {
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response;
    const body = (await response.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    const message = body?.error ?? body?.message ?? body?.msg;
    return new AppError(
      typeof message === "string"
        ? message
        : `Request failed (${response.status}).`,
      response.status
    );
  }
  // 응답을 받지 못했거나 읽다가 끊긴 경우. 저장은 서버에서 끝났을 수 있습니다.
  const cause: unknown =
    error instanceof FunctionsFetchError ? error.context : error;
  const maybeSaved =
    operation === "save"
      ? " The word may already be saved, so check Notion before retrying."
      : "";
  if ((cause as Error | undefined)?.name === "TimeoutError") {
    return new AppError(
      `The server took too long to answer.${maybeSaved || " Please try again."}`,
      undefined,
      "timeout"
    );
  }
  if (error instanceof FunctionsFetchError) {
    return new AppError(
      `Network error.${maybeSaved || " Check your connection."}`,
      undefined,
      "network"
    );
  }
  return new AppError(`Unexpected error.${maybeSaved}`);
}

async function invoke(
  name: "gemini" | "notion",
  body: Record<string, unknown>,
  session: Session
): Promise<unknown> {
  const { data, error } = (await functions.invoke(name, {
    body,
    headers: { Authorization: `Bearer ${session.access_token}` },
  })) as { data: unknown; error: unknown };
  if (error) {
    throw await toAppError(error, name === "notion" ? "save" : "search");
  }
  return data;
}

export async function getDefinition(word: string): Promise<Result> {
  const body = (await invoke(
    "gemini",
    { word },
    await requireSession()
  )) as { data?: unknown } | null;
  const result = parseResult(body?.data);
  if (!result) {
    throw new AppError(
      "No definition found for that word.",
      undefined,
      "not-found"
    );
  }
  return result;
}

/**
 * 저장에 실패하면 AppError를 던집니다.
 * 저장은 됐지만 응답에 링크가 없으면 null을 돌려줍니다(다시 저장하면 중복됨).
 */
export async function saveToNotion(definition: Result): Promise<string | null> {
  const session = await requireSession();
  // 시간 초과 뒤에도 서버에서는 저장이 끝났을 수 있습니다(toAppError의 안내 참고).
  // userId는 현재 /notion 함수가 요구합니다. 새 함수는 토큰에서 사용자를 확인해야 합니다.
  const body = (await invoke(
    "notion",
    { data: definition, userId: session.user.id },
    session
  )) as { data?: { url?: unknown } } | null;
  const pageUrl = body?.data?.url;
  return typeof pageUrl === "string" ? pageUrl : null;
}
