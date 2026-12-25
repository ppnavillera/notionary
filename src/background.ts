// src/background.ts

import { AUTH_STORAGE_KEY, WEB_APP_ORIGIN } from "./config";
import { gatePageUrl, syncPopup } from "./gate";
import { adoptSession, readStoredUser } from "./lib/supabase";
import {
  ExtensionMessage,
  isSetupForUser,
  parseExtensionMessage,
} from "./messages";

// content script는 저장된 토큰을 읽을 수 없게 합니다.
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

async function handleInstalled() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "reactContextMenu",
      title: "Notionary에서 '%s' 검색하기",
      contexts: ["selection"],
    });
  });

  // 이전 버전의 session은 검증 없이 저장된 값이라 버리고 다시 로그인받습니다.
  const { session } = await chrome.storage.local.get("session");
  if (session) {
    await chrome.storage.local.remove(["session", "notionSetup"]);
  }
  await chrome.storage.local.remove("searchWord");
  await syncPopup();
}

chrome.runtime.onInstalled.addListener(() => void handleInstalled());

chrome.runtime.onStartup.addListener(() => {
  void syncPopup();
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (AUTH_STORAGE_KEY in changes || "notionSetup" in changes) void syncPopup();
});

async function handleIconClick() {
  const gate = await syncPopup();
  if (gate !== "popup") {
    await chrome.tabs.create({ url: gatePageUrl(gate) });
    return;
  }
  try {
    await chrome.action.openPopup();
  } catch (error) {
    // popup은 켜졌으므로 다음 클릭에 열립니다.
    console.error("[BACKGROUND] popup 열기 실패:", error);
  }
}

// popup이 설정되어 있지 않을 때만 호출됩니다.
chrome.action.onClicked.addListener(() => void handleIconClick());

async function handleMenuClick(info: chrome.contextMenus.OnClickData) {
  if (info.menuItemId !== "reactContextMenu") return;

  const word = info.selectionText?.trim();
  if (!word) return;

  const gate = await syncPopup();
  const url =
    gate === "popup"
      ? chrome.runtime.getURL(`index.html?word=${encodeURIComponent(word)}`)
      : gatePageUrl(gate);
  await chrome.tabs.create({ url });
}

chrome.contextMenus.onClicked.addListener(
  (info) => void handleMenuClick(info)
);

async function handleAuthMessage(message: ExtensionMessage) {
  if (message.type === "AUTH_SUCCESS") {
    // Supabase가 확인한 토큰만 저장됩니다. 실패하면 기존 로그인은 그대로입니다.
    // 새 세션이 이전 계정의 설정 상태와 함께 남지 않도록 먼저 비웁니다.
    await adoptSession(message.session, () =>
      chrome.storage.local.remove("notionSetup")
    );
    await chrome.storage.local.set({ notionSetup: message.hasNotionSetup });
  } else {
    // 로그인한 상태에서만, 그리고 다른 계정의 설정 완료가 아닐 때만 반영합니다.
    const user = await readStoredUser();
    if (!user || !isSetupForUser(message.userId, user.id)) return;
    await chrome.storage.local.set({ notionSetup: true });
  }
  await syncPopup();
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
      console.error("[BACKGROUND] 인증 메시지 처리 실패:", (error as Error).message);
      sendResponse({ ok: false });
    });

  return true; // 저장이 끝난 뒤 응답
});
