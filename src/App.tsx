// src/App.tsx

import {
  ChangeEvent,
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";
import loadingImage from "./assets/loading.gif";
import { getDefinition, saveToNotion } from "./lib/api";
import { readStoredUser, signOut } from "./lib/supabase";
import { AppError, Result } from "./types";
import { AUTH_STORAGE_KEY, LOGIN_URL, SETUP_URL } from "./config";
import { syncPopup } from "./gate";
import * as S from "./App.styles"; // 스타일 컴포넌트들을 S 라는 이름으로 모두 가져오기
import { User } from "@supabase/auth-js";

type Status = "idle" | "loading" | "success" | "error" | "saving" | "saved";

const toShownError = (error: unknown) =>
  error instanceof AppError ? error : new AppError("Unexpected error.");

function App() {
  const [status, setStatus] = useState<Status>("idle");
  const [value, setValue] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<AppError | null>(null);
  const [saveError, setSaveError] = useState<AppError | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  // 1. 검색 로직을 useCallback으로 감싸서 불필요한 재생성 방지
  const performSearch = useCallback(async (input: string) => {
    const word = input.trim();
    if (!word) return;
    setStatus("loading");
    setSaveError(null);
    try {
      setResult(await getDefinition(word));
      setStatus("success");
    } catch (error) {
      console.error("Error fetching word:", error);
      setSearchError(toShownError(error));
      setStatus("error");
    }
  }, []);

  // 저장소의 세션을 따라갑니다. 네트워크를 기다리지 않습니다.
  useEffect(() => {
    const loadUser = () =>
      readStoredUser()
        .then(setUser)
        .catch((error) => console.error("Error reading session:", error))
        .finally(() => setLoading(false));
    const onChanged = (
      changes: { [key: string]: chrome.storage.StorageChange },
      area: string
    ) => {
      if (area === "local" && AUTH_STORAGE_KEY in changes) loadUser();
    };

    loadUser();
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  // 컨텍스트 메뉴에서 넘긴 단어는 URL에서 한 번만 읽습니다.
  const isLoggedIn = user !== null;
  useEffect(() => {
    if (!isLoggedIn) return;
    const word = new URLSearchParams(window.location.search).get("word");
    if (!word) return;
    window.history.replaceState(null, "", window.location.pathname);
    setValue(word);
    performSearch(word);
  }, [isLoggedIn, performSearch]);

  const handleLogout = async () => {
    await signOut();
    await syncPopup();
    setUser(null);
    window.close();
  };

  if (loading) {
    return <div>로딩 중...</div>;
  }
  // 👈 중복된 로딩 블록 제거됨

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
  };

  const handleCopyUrl = () => {
    if (!url) return;
    navigator.clipboard
      .writeText(url)
      .then(() => alert("URL copied to clipboard!"));
  };

  const onSave = async () => {
    if (!result) return;
    setStatus("saving");
    setSaveError(null);
    try {
      setUrl(await saveToNotion(result));
      setStatus("saved");
      setResult(null);
      setValue("");
    } catch (error) {
      // 결과를 그대로 두고 다시 저장할 수 있게 합니다.
      console.error("Error saving to Notion:", error);
      setSaveError(toShownError(error));
      setStatus("success");
    }
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    performSearch(value);
  };

  // 4. handleRetry 기능 구현
  const handleRetry = () => {
    performSearch(value);
  };
  // 로그인 버튼 렌더링 부분 수정
  const renderNotLoggedIn = () => (
    <S.Container>
      <S.Title>Notionary</S.Title>
      <p>로그인이 필요합니다</p>
      <a href={LOGIN_URL} target="_blank" rel="noopener noreferrer">
        로그인하기
      </a>
    </S.Container>
  );

  const loginAgain = (
    <a href={LOGIN_URL} target="_blank" rel="noopener noreferrer">
      Log in again
    </a>
  );

  const main = () => (
    <S.Container>
      <S.AccountEmail title={user?.email}>{user?.email}</S.AccountEmail>
      <S.LogoutButton onClick={handleLogout} title="Logout">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
          />
        </svg>
      </S.LogoutButton>
      {status === "idle" && (
        <S.InputSection>
          <S.Title>Notionary</S.Title>
          <S.Form onSubmit={onSubmit}>
            <S.Input
              type="text"
              value={value}
              onChange={handleChange}
              placeholder="Enter a word"
            />
            <S.SubmitButton type="submit" disabled={!value.trim()}>
              Search
            </S.SubmitButton>
          </S.Form>
        </S.InputSection>
      )}

      {(status === "loading" || status === "saving") && (
        <S.LoadingContainer>
          <img src={loadingImage} alt="Loading..." style={{ width: "80px" }} />
        </S.LoadingContainer>
      )}

      {status === "error" && (
        <S.ErrorContainer role="alert">
          <S.ErrorTitle>Could not find that word</S.ErrorTitle>
          {searchError && <S.ErrorDetail>{searchError.message}</S.ErrorDetail>}
          {searchError?.status === 401 && loginAgain}
          <S.ActionGroup>
            <S.SecondaryButton onClick={() => setStatus("idle")}>
              Home
            </S.SecondaryButton>
            <S.PrimaryButton onClick={handleRetry}>Retry</S.PrimaryButton>
          </S.ActionGroup>
        </S.ErrorContainer>
      )}

      {status === "success" && result && (
        <S.ResponseSection>
          <S.Header>
            <S.WordTitle>{result.word}</S.WordTitle>
            <S.Pronunciation>{result.pronunciation}</S.Pronunciation>
          </S.Header>
          <S.RowsContainer>
            <S.LongRow>
              <S.Key>Definition 1:</S.Key>
              <S.Value>{result.definition1}</S.Value>
            </S.LongRow>
            {result.definition2 && (
              <S.LongRow>
                <S.Key>Definition 2:</S.Key>
                <S.Value>{result.definition2}</S.Value>
              </S.LongRow>
            )}
            <S.LongRow>
              <S.Key>Example:</S.Key>
              <S.Value>{result.example}</S.Value>
            </S.LongRow>
            {result.synonyms && (
              <S.LongRow>
                <S.Key>Synonyms:</S.Key>{" "}
                {/* 각 동의어를 Tag로 만들기 위해 컨테이너와 map 함수 사용 */}
                <S.TagContainer>
                  {result.synonyms.map((synonym) => (
                    <S.Tag key={synonym}>{synonym}</S.Tag>
                  ))}
                </S.TagContainer>
              </S.LongRow>
            )}
            {result.antonyms && (
              <S.LongRow>
                <S.Key>Antonyms:</S.Key>
                <S.TagContainer>
                  {result.antonyms.map((antonym) => (
                    <S.Tag key={antonym}>{antonym}</S.Tag>
                  ))}
                </S.TagContainer>
              </S.LongRow>
            )}
          </S.RowsContainer>
          {saveError && (
            <S.ErrorBanner role="alert">
              <S.ErrorDetail>Could not save: {saveError.message}</S.ErrorDetail>
              {saveError.status === 401 ? (
                loginAgain
              ) : (
                <a href={SETUP_URL} target="_blank" rel="noopener noreferrer">
                  Reconnect Notion
                </a>
              )}
            </S.ErrorBanner>
          )}
          <S.ButtonContainer>
            {/* 왼쪽 (Tertiary Action) */}
            <S.GhostButton onClick={() => setStatus("idle")}>
              Home
            </S.GhostButton>

            {/* 오른쪽 (Primary/Secondary Actions) */}
            <S.ActionGroup>
              <S.SecondaryButton onClick={handleRetry}>Retry</S.SecondaryButton>
              <S.PrimaryButton onClick={onSave}>
                {saveError ? "Retry save" : "Save"}
              </S.PrimaryButton>
            </S.ActionGroup>
          </S.ButtonContainer>
        </S.ResponseSection>
      )}

      {status === "saved" && (
        <S.SuccessContainer>
          <S.SuccessIcon>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </S.SuccessIcon>
          <S.SuccessMessage>Saved to Notion!</S.SuccessMessage>
          {url && (
            <S.UrlContainer>
              <S.StyledLink href={url} target="_blank" rel="noopener noreferrer">
                {url.length > 25 ? `${url.substring(0, 25)}...` : url}
              </S.StyledLink>
              <S.CopyButton onClick={handleCopyUrl}>Copy</S.CopyButton>
            </S.UrlContainer>
          )}
          <S.PrimaryButton onClick={() => setStatus("idle")}>
            Search Another Word
          </S.PrimaryButton>
        </S.SuccessContainer>
      )}
    </S.Container>
  );

  // return 부분 수정
  return <S.Body>{!user ? renderNotLoggedIn() : main()}</S.Body>;
}

export default App;
