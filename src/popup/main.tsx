import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

// 이전 버전이 localStorage에 남긴 세션 사본을 지웁니다.
localStorage.removeItem("sb-nxogwwumniauclwarsbt-auth-token");

// 탭으로 열었을 때만 값이 있습니다(popup에서는 undefined).
void chrome.tabs.getCurrent().then((tab) => {
  if (tab) document.documentElement.classList.add("in-tab");
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
