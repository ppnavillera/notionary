// src/config.ts

export const WEB_APP_ORIGIN = "https://dazzling-madeleine-81d74c.netlify.app";

// URL에 반드시 ?from=extension 파라미터 포함
export const LOGIN_URL = `${WEB_APP_ORIGIN}/?from=extension`;
export const SETUP_URL = `${WEB_APP_ORIGIN}/main?from=extension`;

export const SUPABASE_URL = "https://nxogwwumniauclwarsbt.supabase.co";
// anon key는 공개용입니다. 사용자 권한은 로그인 토큰으로 확인합니다.
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54b2d3d3VtbmlhdWNsd2Fyc2J0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDAxNTM1NjksImV4cCI6MjA1NTcyOTU2OX0.o7e696iNElpKs04ALRA4esvgLgUSsS559zYW4wLVqVw";

// 로그인 세션을 저장하는 chrome.storage.local 키
export const AUTH_STORAGE_KEY = "notionaryAuth";
export const REQUEST_TIMEOUT_MS = 30_000;
