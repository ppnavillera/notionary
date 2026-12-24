export interface Result {
  word: string;
  pronunciation: string;
  definition1: string;
  definition2: string | null;
  example: string;
  synonyms: string[] | null;
  antonyms: string[] | null;
}

/** 사용자에게 보여 줄 수 있는 요청 실패. status는 HTTP 응답이 있을 때만 채웁니다. */
export class AppError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "AppError";
    this.status = status;
  }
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
