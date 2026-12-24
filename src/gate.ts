// src/gate.ts
// 아이콘을 눌렀을 때 무엇을 보여 줄지 결정하는 한 곳.
import { AUTH_STORAGE_KEY, LOGIN_URL, SETUP_URL } from "./config";

export type Gate = "login" | "setup" | "popup";

export function resolveGate(stored: Record<string, unknown>): Gate {
  if (!stored[AUTH_STORAGE_KEY]) return "login";
  return stored.notionSetup === true ? "popup" : "setup";
}

export const gatePageUrl = (gate: "login" | "setup") =>
  gate === "login" ? LOGIN_URL : SETUP_URL;

async function applyGate(): Promise<Gate> {
  const gate = resolveGate(
    await chrome.storage.local.get([AUTH_STORAGE_KEY, "notionSetup"])
  );
  await chrome.action.setPopup({ popup: gate === "popup" ? "index.html" : "" });
  return gate;
}

let queue: Promise<unknown> = Promise.resolve();

/** 저장된 상태에 맞게 popup을 켜거나 끕니다. 호출 순서대로 적용합니다. */
export function syncPopup(): Promise<Gate> {
  const next = queue.then(applyGate, applyGate);
  queue = next;
  return next;
}
