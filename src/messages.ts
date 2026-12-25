// src/messages.ts
// 웹앱 → content script → background 메시지 형식과 검사 함수.
// NOTIONARY_* 문자열을 바꾸면 notionary-netlify도 함께 바꿔야 합니다.

export interface SessionPayload {
  access_token: string;
  refresh_token: string;
  user: { id: string; email?: string };
}

export type ExtensionMessage =
  | { type: "AUTH_SUCCESS"; session: SessionPayload; hasNotionSetup: boolean }
  | { type: "NOTION_SETUP_COMPLETE"; userId?: string };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

export function isSessionPayload(value: unknown): value is SessionPayload {
  return (
    isRecord(value) &&
    isText(value.access_token) &&
    isText(value.refresh_token) &&
    isRecord(value.user) &&
    isText(value.user.id)
  );
}

// hasNotionSetup이 boolean인 것을 요구합니다. 웹앱에서 URL의 세션을 그대로
// 넘기는 경로는 이 필드를 보내지 않으므로 함께 거부됩니다.
function parseAuth(data: Record<string, unknown>): ExtensionMessage | null {
  const { session, hasNotionSetup } = data;
  if (!isSessionPayload(session) || typeof hasNotionSetup !== "boolean") {
    return null;
  }
  return { type: "AUTH_SUCCESS", session, hasNotionSetup };
}

// userId는 없을 수 있습니다(이전 웹앱). 있는데 형식이 틀리면 거부합니다.
function parseSetup(data: Record<string, unknown>): ExtensionMessage | null {
  const { userId } = data;
  if (userId === undefined) return { type: "NOTION_SETUP_COMPLETE" };
  return isText(userId) ? { type: "NOTION_SETUP_COMPLETE", userId } : null;
}

/** 설정 완료 메시지를 현재 로그인한 사용자에게 반영해도 되는지 */
export function isSetupForUser(
  messageUserId: string | undefined,
  currentUserId: string
): boolean {
  return messageUserId === undefined || messageUserId === currentUserId;
}

/** 웹앱이 window.postMessage로 보낸 값 */
export function parsePageMessage(data: unknown): ExtensionMessage | null {
  if (!isRecord(data)) return null;
  if (data.type === "NOTIONARY_AUTH_SUCCESS") return parseAuth(data);
  if (data.type === "NOTIONARY_NOTION_SETUP_COMPLETE") return parseSetup(data);
  return null;
}

/** content script가 chrome.runtime.sendMessage로 보낸 값 */
export function parseExtensionMessage(data: unknown): ExtensionMessage | null {
  if (!isRecord(data)) return null;
  if (data.type === "AUTH_SUCCESS") return parseAuth(data);
  if (data.type === "NOTION_SETUP_COMPLETE") return parseSetup(data);
  return null;
}
