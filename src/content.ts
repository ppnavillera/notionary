// src/content.ts
// manifest에서 Netlify 웹앱에만 주입됩니다. vite.content.config.ts로 단독 빌드합니다.
import { WEB_APP_ORIGIN } from "./config";
import { parsePageMessage } from "./messages";

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== WEB_APP_ORIGIN) return;

  const message = parsePageMessage(event.data);
  if (!message) return;

  chrome.runtime.sendMessage(message, () => {
    if (chrome.runtime.lastError) {
      console.error(
        "[CONTENT] 메시지 전송 에러:",
        chrome.runtime.lastError.message
      );
    }
  });
});

function markExtensionFlag() {
  if (window.location.search.includes("from=extension")) {
    document.body.setAttribute("data-from-extension", "true");
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", markExtensionFlag);
} else {
  markExtensionFlag();
}
