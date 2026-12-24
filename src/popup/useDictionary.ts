import { useCallback, useEffect, useState } from "react";
import { getDefinition, saveToNotion } from "../lib/api";
import { AppError, Result } from "../types";

export type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: AppError }
  | { status: "success"; result: Result; saveError: AppError | null }
  | { status: "saving"; result: Result }
  | { status: "saved"; url: string | null };

const toAppError = (error: unknown) =>
  error instanceof AppError ? error : new AppError("Unexpected error.");

export function useDictionary(isLoggedIn: boolean) {
  const [state, setState] = useState<State>({ status: "idle" });
  const [value, setValue] = useState("");

  const search = useCallback(async (input: string) => {
    const word = input.trim();
    if (!word) return;
    setState({ status: "loading" });
    try {
      const result = await getDefinition(word);
      setState({ status: "success", result, saveError: null });
    } catch (error) {
      console.error("Error fetching word:", error);
      setState({ status: "error", error: toAppError(error) });
    }
  }, []);

  const save = async (result: Result) => {
    setState({ status: "saving", result });
    try {
      const url = await saveToNotion(result);
      setState({ status: "saved", url });
      setValue("");
    } catch (error) {
      // 결과를 그대로 두고 다시 저장할 수 있게 합니다.
      console.error("Error saving to Notion:", error);
      setState({ status: "success", result, saveError: toAppError(error) });
    }
  };

  // 컨텍스트 메뉴에서 넘긴 단어는 URL에서 한 번만 읽습니다.
  useEffect(() => {
    if (!isLoggedIn) return;
    const word = new URLSearchParams(window.location.search).get("word");
    if (!word) return;
    window.history.replaceState(null, "", window.location.pathname);
    setValue(word);
    void search(word);
  }, [isLoggedIn, search]);

  return {
    state,
    value,
    setValue,
    search: (word: string) => void search(word),
    save: (result: Result) => void save(result),
    goHome: () => setState({ status: "idle" }),
  };
}
