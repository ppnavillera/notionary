import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { ErrorBoundary } from "./ErrorBoundary.tsx";

// 이전 버전이 localStorage에 남긴 세션 사본을 지웁니다.
localStorage.removeItem("sb-nxogwwumniauclwarsbt-auth-token");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
