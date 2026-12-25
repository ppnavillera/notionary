export interface Result {
  word: string;
  pronunciation: string;
  definition1: string;
  definition2: string | null;
  example: string;
  synonyms: string[] | null;
  antonyms: string[] | null;
}

export type ErrorKind = "network" | "timeout" | "not-found";

/** 사용자에게 보여 줄 수 있는 요청 실패. status는 HTTP 응답이 있을 때만 채웁니다. */
export class AppError extends Error {
  readonly status?: number;

  readonly kind?: ErrorKind;

  constructor(message: string, status?: number, kind?: ErrorKind) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.kind = kind;
  }
}

/** 검색 실패 화면의 제목 */
export function searchErrorTitle(error: AppError): string {
  if (error.status === 401) return "Please log in again";
  if (error.kind === "network") return "Connection problem";
  if (error.kind === "timeout") return "Request timed out";
  if (error.kind === "not-found") return "Could not find that word";
  return "Search failed";
}

/**
 * 저장 실패가 Notion 연결을 다시 설정해야 풀리는 종류인지.
 * 현재 /notion은 400·404로, 새 버전은 404 또는 "reconnect Notion" 문구로 알려줍니다.
 */
export function needsNotionReconnect(error: AppError): boolean {
  return (
    error.status === 400 ||
    error.status === 404 ||
    /reconnect notion/i.test(error.message)
  );
}

const text = (value: unknown): string | null =>
  typeof value === "string" && value.trim() ? value : null;

const list = (value: unknown): string[] | null => {
  if (!Array.isArray(value)) return null;
  const items = value.map(text).filter((item) => item !== null);
  return items.length > 0 ? [...new Set(items)] : null;
};

/**
 * Gemini가 만든 JSON을 검사합니다. 단어와 첫 번째 뜻이 없으면 null이고,
 * 나머지 잘못된 값은 비워서 화면과 저장이 깨지지 않게 합니다.
 */
export function parseResult(data: unknown): Result | null {
  if (typeof data !== "object" || data === null) return null;
  const raw = data as Record<string, unknown>;

  const word = text(raw.word);
  const definition1 = text(raw.definition1);
  if (!word || !definition1) return null;

  return {
    word,
    pronunciation: text(raw.pronunciation) ?? "",
    definition1,
    definition2: text(raw.definition2),
    example: text(raw.example) ?? "",
    synonyms: list(raw.synonyms),
    antonyms: list(raw.antonyms),
  };
}
