// src/background.ts

import { LOGIN_URL, SETUP_URL, WEB_APP_ORIGIN } from "./config";
import { parseExtensionMessage } from "./messages";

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

// // 메시지 수신 핸들러
// chrome.runtime.onMessage.addListener((message, sender) => {
//   console.log("[BACKGROUND] 메시지 수신:", message);

//   if (message.type === "AUTH_SUCCESS" && message.session) {
//     chrome.storage.local.set(
//       {
//         session: message.session,
//         notionSetup: message.hasNotionSetup || false, // 서버에서 받은 상태 저장
//       },
//       async () => {
//         console.log("[BACKGROUND] 세션 및 Notion 상태 저장:", {
//           hasSession: true,
//           notionSetup: message.hasNotionSetup,
//         });

//         // Notion 설정이 이미 되어있으면 popup 활성화
//         if (message.hasNotionSetup) {
//           await chrome.action.setPopup({ popup: "index.html" });
//         }
//       }
//     );
//   }
//   // Notion 설정 완료 처리
//   if (message.type === "NOTION_SETUP_COMPLETE") {
//     chrome.storage.local.set({ notionSetup: true }, async () => {
//       console.log("[BACKGROUND] Notion 설정 완료 저장");
//       // 이제 popup 활성화
//       await chrome.action.setPopup({ popup: "index.html" });
//     });
//   }
//   return true;
// });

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

chrome.runtime.onMessage.addListener((raw, sender) => {
  // content script의 origin 검사와 별개로, 보낸 쪽을 다시 확인합니다.
  if (
    sender.id !== chrome.runtime.id ||
    sender.origin !== WEB_APP_ORIGIN ||
    sender.frameId !== 0
  ) {
    return;
  }

  const message = parseExtensionMessage(raw);
  if (message?.type !== "AUTH_SUCCESS") return;

  chrome.storage.local.set(
    { session: message.session, notionSetup: message.hasNotionSetup },
    async () => {
      if (message.hasNotionSetup) {
        await chrome.action.setPopup({ popup: "index.html" });
      }
    }
  );
});
