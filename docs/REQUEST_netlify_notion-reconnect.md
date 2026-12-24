# 수정 요청: Notion 연결을 다시 설정할 수 있게 해 주세요

> **상태 (2026-12-25):** 로컬 notionary-netlify에 구현되어 있습니다(재설정 버튼, upsert). 배포본 확인만 필요합니다.

- 요청: notionary 확장 쪽
- 대상 저장소: notionary-netlify
- 대상 파일: `app/routes/main.tsx`

## 증상
확장 팝업에서 단어를 저장하면 `/notion` Edge Function이 400을 반환합니다.

```
{ error: "❌ Page not found: 220dd4712d85801d9fe9f02f2c64a5ac … Make sure the page exists and is shared with the integration." }
```

DB에 저장된 Notion 페이지를 더 이상 찾을 수 없는 상태입니다. 페이지가 삭제됐거나 연동 연결이 끊긴 것으로 보입니다. 해결하려면 사용자가 API 키나 페이지 링크를 새로 입력해야 하는데, 웹앱에서 그렇게 할 방법이 없습니다.

## 원인
1. **재설정 UI가 없음.** `main.tsx`는 `hasNotionSetup = notion?.api_key || isCompleted`가 참이면 "You already have a Notion set up!🎉"만 보여 주고 설정 폼(`fetcher.Form`)을 렌더링하지 않습니다(375행 부근).
2. **action이 insert만 함.** `action`이 `supabase.from("notion").insert({ api_key, page_id })`를 호출합니다(71~77행 부근). `notion` 테이블은 `user_id`가 기본 키라서(notionary-server `supabase/migrations/20250804171426_remote_schema.sql`), 폼을 다시 열어도 이미 행이 있는 사용자는 insert가 실패합니다. 그리고 `api_key`, `page_id`에 각각 unique 제약이 걸려 있습니다.

## 요청 사항
1. "already set up" 화면에 **"Notion 연결 다시 설정"** 버튼을 추가해 주세요. 누르면 기존 설정 폼(API 키 입력 → 페이지 링크 입력)이 다시 나와야 합니다.
2. action을 **사용자당 한 행만 유지하도록** 바꿔 주세요. 예: `upsert({ user_id: user.id, api_key, page_id }, { onConflict: "user_id" })`. `user_id`가 기본 키라 `onConflict: "user_id"`가 그대로 동작합니다. 다만 `api_key`/`page_id` unique 제약 때문에 다른 계정이 이미 쓰는 키나 페이지를 입력하면 실패하니, 이 경우 알아보기 쉬운 오류 메시지를 보여 주세요. RLS 정책도 update를 허용하는지 확인해 주세요.
3. 재설정할 때 API 키 입력을 비워 두면 **기존 키를 유지**하는 방식도 괜찮습니다. 페이지 링크만 바꾸는 경우가 가장 흔할 것 같습니다. 이 부분은 선택 사항입니다.

## 완료 기준
- 이미 설정된 계정으로 `/main?from=extension`에 들어가 재설정 버튼을 누르면 새 API 키와 페이지 링크를 저장할 수 있다.
- 저장한 뒤 `notion` 테이블에서 해당 `user_id`의 행이 정확히 1개이고 새 값으로 바뀌어 있다.
- 다시 `/main`에 들어가면 "already set up" 화면이 정상적으로 나온다.
- 확장 팝업에서 단어를 저장하면 새 페이지에 행이 생긴다. 이 확인은 확장 쪽에서 하겠습니다.

## 주의
- `window.postMessage`로 보내는 메시지 타입 문자열(`NOTIONARY_AUTH_SUCCESS`, `NOTIONARY_NOTION_SETUP_COMPLETE`)과 payload 형태는 바꾸지 말아 주세요. 확장의 `content.ts`가 이 값에 의존합니다.
- API 키 값을 콘솔에 출력하지 말아 주세요. 지금 action의 `console.log("Form Data:", { notionApiKey, ... })`가 키를 그대로 서버 로그에 남깁니다. 이번 수정 때 함께 지워 주시면 좋겠습니다.
