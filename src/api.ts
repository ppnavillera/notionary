// src/api.ts

import axios from "axios";
import { AppError, Result } from "./types";
import { supabase } from "./supabaseClient";

// const url = "http://127.0.0.1:54321/functions/v1";

const url = "https://nxogwwumniauclwarsbt.supabase.co/functions/v1";
// "https://nxogwwumniauclwarsbt.supabase.co/functions/v1/enkoextension";

const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0";

// Edge Function은 실패 사유를 { error: string }으로 돌려줍니다.
function toAppError(err: unknown): AppError {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.error;
    return new AppError(
      typeof message === "string" ? message : err.message,
      err.response?.status
    );
  }
  return new AppError("Unexpected error.");
}

export async function getDefinition(word: string): Promise<Result> {
  let body;
  try {
    const response = await axios.post(
      url + "/gemini",
      { word },
      { headers: { "Content-Type": "application/json" } }
    );
    body = response.data;
  } catch (err) {
    throw toAppError(err);
  }

  if (!body?.data) {
    throw new AppError("No data found for the given word.");
  }
  return body.data;
}

/**
 * 저장에 실패하면 AppError를 던집니다.
 * 저장은 됐지만 응답에 링크가 없으면 null을 돌려줍니다(다시 저장하면 중복됨).
 */
export async function saveToNotion(definition: Result): Promise<string | null> {
  const storage = await chrome.storage.local.get("session");
  const userId = storage.session?.user?.id;

  if (!userId) {
    throw new AppError("No session found. Please log in again.");
  }

  let body;
  try {
    const response = await axios.post(
      url + "/notion",
      { data: definition, userId },
      {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    body = response.data;
  } catch (err) {
    throw toAppError(err);
  }

  const pageUrl = body?.data?.url;
  return typeof pageUrl === "string" ? pageUrl : null;
}

export async function signOut() {
  await supabase.auth.signOut();
}
