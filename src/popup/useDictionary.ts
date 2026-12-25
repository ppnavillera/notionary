import { useCallback, useEffect, useRef, useState } from "react";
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

export function useDictionary(userId: string | undefined) {
  const isLoggedIn = userId !== undefined;
  const [state, setState] = useState<State>({ status: "idle" });
  const [value, setValue] = useState("");
  // goHome 이전에 보낸 요청의 응답은 버립니다(요청 중 로그아웃).
  const generation = useRef(0);

  const goHome = useCallback(() => {
    generation.current += 1;
    setState({ status: "idle" });
  }, []);

  // 다른 계정으로 바뀌면 이전 계정의 결과를 지웁니다.
  // 세션이 잠시 끊긴 동안(undefined)에는 결과를 유지합니다.
  const lastUserId = useRef(userId);
  useEffect(() => {
    if (!userId) return;
    if (lastUserId.current && lastUserId.current !== userId) goHome();
    lastUserId.current = userId;
  }, [userId, goHome]);

  const search = useCallback(async (input: string) => {
    const word = input.trim();
    if (!word) return;
    setState({ status: "loading" });
    const started = generation.current;
    try {
      const result = await getDefinition(word);
      if (started !== generation.current) return;
      setState({ status: "success", result, saveError: null });
    } catch (error) {
      console.error("Error fetching word:", error);
      if (started !== generation.current) return;
      setState({ status: "error", error: toAppError(error) });
    }
  }, []);

  const save = async (result: Result) => {
    setState({ status: "saving", result });
    const started = generation.current;
    try {
      const url = await saveToNotion(result);
      if (started !== generation.current) return;
      setState({ status: "saved", url });
      setValue("");
    } catch (error) {
      // 결과를 그대로 두고 다시 저장할 수 있게 합니다.
      console.error("Error saving to Notion:", error);
      if (started !== generation.current) return;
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
    goHome,
  };
}
