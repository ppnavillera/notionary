import loadingImage from "../assets/loading.gif";
import { WEB_APP_ORIGIN } from "../config";
import * as S from "./App.styles"; // 스타일 컴포넌트들을 S 라는 이름으로 모두 가져오기
import { useDictionary } from "./useDictionary";
import { useSession } from "./useSession";
import { ErrorView } from "./views/ErrorView";
import { LoginLink } from "./views/LoginLink";
import { ResultView } from "./views/ResultView";
import { SavedView } from "./views/SavedView";
import { SearchView } from "./views/SearchView";

function App() {
  const { user, loading, logout } = useSession();
  const { state, value, setValue, search, save, goHome } = useDictionary(
    user !== null
  );

  // 직접 로그아웃할 때는 남은 결과를 지웁니다.
  const onLogout = () => {
    goHome();
    logout();
  };

  if (loading) {
    return <div role="status">로딩 중...</div>;
  }

  // 요청 중이거나 결과가 있을 때 세션이 끊기면 화면을 유지합니다.
  // 결과와 저장 오류가 남고, 401 오류에는 다시 로그인 링크가 붙습니다.
  if (!user && state.status === "idle") {
    return (
      <S.Body>
        <S.Container>
          <S.Title>Notionary</S.Title>
          <p>로그인이 필요합니다</p>
          <LoginLink label="로그인하기" />
          {/* from=extension을 붙이면 같은 계정으로 바로 다시 로그인됩니다. */}
          <S.HelperText>
            다른 계정으로 로그인하려면 웹앱에서 먼저 로그아웃해 주세요.{" "}
            <a href={WEB_APP_ORIGIN} target="_blank" rel="noopener noreferrer">
              웹앱 열기
            </a>
          </S.HelperText>
        </S.Container>
      </S.Body>
    );
  }

  return (
    <S.Body>
      <S.Container>
        {user && (
          <>
            <S.AccountEmail title={user.email}>{user.email}</S.AccountEmail>
            <S.LogoutButton onClick={onLogout} title="Logout" aria-label="Logout">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
            </S.LogoutButton>
          </>
        )}

        {state.status === "idle" && (
          <SearchView value={value} onChange={setValue} onSearch={search} />
        )}
        {(state.status === "loading" || state.status === "saving") && (
          <S.LoadingContainer role="status">
            <img src={loadingImage} alt="Loading..." style={{ width: "80px" }} />
          </S.LoadingContainer>
        )}
        {state.status === "error" && (
          <ErrorView
            error={state.error}
            onHome={goHome}
            onRetry={() => search(value)}
          />
        )}
        {state.status === "success" && (
          <ResultView
            result={state.result}
            saveError={state.saveError}
            onHome={goHome}
            onRetry={() => search(value)}
            onSave={() => save(state.result)}
          />
        )}
        {state.status === "saved" && (
          <SavedView url={state.url} onHome={goHome} />
        )}
      </S.Container>
    </S.Body>
  );
}

export default App;
