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
