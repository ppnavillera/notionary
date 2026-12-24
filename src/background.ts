// src/background.ts

import { LOGIN_URL, SETUP_URL, WEB_APP_ORIGIN } from "./config";
import { ExtensionMessage, parseExtensionMessage } from "./messages";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "reactContextMenu",
      title: "Notionary에서 '%s' 검색하기",
      contexts: ["selection"],
    });
  });
});
chrome.action.onClicked.addListener(async () => {
  console.log("[BACKGROUND] Extension 아이콘 클릭됨");
  // 현재 popup 상태 확인
  const popup = await chrome.action.getPopup({});
  console.log("[BACKGROUND] 현재 popup:", popup);
  const storage = await chrome.storage.local.get(["session", "notionSetup"]);

  if (!storage.session) {
    console.log("[BACKGROUND] 세션 없음 - 새 창 열기");

    // popup이 설정되어 있다면 비활성화
    if (popup) {
      await chrome.action.setPopup({ popup: "" });
      console.log("[BACKGROUND] 기존 popup 비활성화");
    }

    chrome.tabs.create({ url: LOGIN_URL });
  } else if (!storage.notionSetup) {
    // 로그인은 됐지만 Notion 설정 안 됨
    console.log("[BACKGROUND] Notion 설정 안 됨 - 설정 페이지 열기");
    chrome.tabs.create({ url: SETUP_URL });
  } else {
    // 모두 완료
    console.log("[BACKGROUND] 모든 설정 완료 - popup 열기");
    await chrome.action.setPopup({ popup: "index.html" });
    chrome.action.openPopup();
  }
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== "reactContextMenu") return;

  const word = info.selectionText?.trim() ?? "";
  const storage = await chrome.storage.local.get(["session", "notionSetup"]);

  if (!storage.session) {
    chrome.tabs.create({ url: LOGIN_URL });
    return;
  }

  if (!storage.notionSetup) {
    chrome.tabs.create({ url: SETUP_URL });
    return;
  }

  if (word) {
    await chrome.storage.local.set({ searchWord: word });
  }

  chrome.tabs.create({
    url: chrome.runtime.getURL("index.html"),
  });
});

async function handleAuthMessage(message: ExtensionMessage) {
  if (message.type === "AUTH_SUCCESS") {
    await chrome.storage.local.set({
      session: message.session,
      notionSetup: message.hasNotionSetup,
    });
    if (message.hasNotionSetup) {
      await chrome.action.setPopup({ popup: "index.html" });
    }
    return;
  }

  // 설정 완료 메시지에는 계정 정보가 없으므로, 로그인한 상태에서만 반영합니다.
  const { session } = await chrome.storage.local.get("session");
  if (!session) return;
  await chrome.storage.local.set({ notionSetup: true });
  await chrome.action.setPopup({ popup: "index.html" });
}

// 저장 순서가 뒤바뀌지 않도록 인증 메시지는 한 번에 하나씩 처리합니다.
let authQueue: Promise<void> = Promise.resolve();

chrome.runtime.onMessage.addListener((raw, sender, sendResponse) => {
  // content script의 origin 검사와 별개로, 보낸 쪽을 다시 확인합니다.
  if (
    sender.id !== chrome.runtime.id ||
    sender.origin !== WEB_APP_ORIGIN ||
    sender.frameId !== 0
  ) {
    return;
  }

  const message = parseExtensionMessage(raw);
  if (!message) return;

  authQueue = authQueue
    .then(() => handleAuthMessage(message))
    .then(() => sendResponse({ ok: true }))
    .catch((error) => {
      console.error("[BACKGROUND] 인증 메시지 처리 실패:", error);
      sendResponse({ ok: false });
    });

  return true; // 저장이 끝난 뒤 응답
});
