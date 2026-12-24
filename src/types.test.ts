import { describe, expect, it } from "vitest";
import { parseResult } from "./types";

const full = {
  word: "complete",
  pronunciation: "/kəmˈpliːt/",
  definition1: "(adj) 완전한",
  definition2: "(v) 완료하다",
  example: "He completed the project.",
  synonyms: ["whole", "total"],
  antonyms: ["partial"],
};

describe("parseResult", () => {
  it("keeps a well-formed result", () => {
    expect(parseResult(full)).toEqual(full);
  });

  it("empties malformed optional fields instead of crashing the popup", () => {
    expect(
      parseResult({
        word: "a",
        definition1: "b",
        synonyms: "similar",
        antonyms: [1, ""],
      })
    ).toEqual({
      word: "a",
      pronunciation: "",
      definition1: "b",
      definition2: null, // /notion은 null일 때만 Definition2를 건너뜁니다.
      example: "",
      synonyms: null,
      antonyms: null,
    });
  });

  it("removes duplicate tags", () => {
    expect(parseResult({ ...full, synonyms: ["a", "a"] })?.synonyms).toEqual([
      "a",
    ]);
  });

  it.each([null, {}, "text", { word: "a" }, { definition1: "b" }])(
    "rejects %j",
    (data) => {
      expect(parseResult(data)).toBeNull();
    }
  );
});
