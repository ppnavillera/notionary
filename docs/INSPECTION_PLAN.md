# Notionary 영역별 점검 계획

> **상태 (2026-12-25, `fix/audit-fixes`):** 확장 쪽 항목은 반영했습니다. 아래 내용은 수정 전 코드 기준의 기록이며 줄 번호와 파일 구조가 지금과 다릅니다. 서버·웹앱 항목(S2, S3, S11, S12)은 아직 남아 있습니다.

## Context
Chrome MV3 확장(팝업 React + background 서비스 워커 + content script)과 외부 Netlify 웹앱·Supabase Edge Functions로 이루어진 저장소를 서브에이전트 3개로 조사했다(아키텍처+모듈 의존, 테스트 현황, 보안). 이 문서는 그 결과를 바탕으로 **영역별로 무엇을, 어떤 순서로, 어떻게 확인할지**를 정한다. 이번 단계에서는 코드를 수정하지 않는다. 수정 방향은 각 항목에 "조치 후보"로만 적어 둔다.

서브에이전트 구성: 계획 모드에서는 Explore 에이전트를 3개까지만 쓸 수 있어서, 아키텍처와 모듈 의존은 한 에이전트가 함께 조사했다. 보안 에이전트는 사용량 한도로 중단된 뒤 저장된 작업을 이어서 마쳤다. 핵심 줄 번호(content.ts:30/:32, api.ts:12-13/:56-66/:74-80)는 직접 다시 확인했고, notionary-netlify의 메시지 전송 코드도 직접 읽었다(§1 A1, §4 S11/S12).

조사 기준: 작업 트리(미커밋 변경 `src/App.tsx`, `src/background.ts`, `CLAUDE.md` 포함). 미커밋 변경은 컨텍스트 메뉴 검색 기능(`contextMenus.onClicked` → `searchWord` → App 자동 검색)과 CLAUDE.md 재작성이다.

---

## 1. 아키텍처 점검

### 확인된 사실
- 런타임 5곳: 팝업(`index.html`→`src/main.tsx`→`src/App.tsx`), 서비스 워커(`src/background.ts`), content script(`src/content.ts`, `<all_urls>`, `document_start`), Netlify 웹앱(외부), Edge Functions `/gemini`·`/notion`(외부).
- storage 키 3개: `session`, `notionSetup`(쓰기는 background.ts:131뿐), `searchWord`(background.ts:107 쓰기 → App.tsx:101 읽기, :104 삭제).
- vite `entryFileNames` ↔ manifest 파일명은 일치. `content.js`/`background.js`는 import가 0개라 지금은 정상.

### 점검 항목
| # | 항목 | 위치 | 확인 방법 |
|---|---|---|---|
| A1 | `NOTION_SETUP_COMPLETE`는 보내기만 하고 처리하는 곳이 없음 → `notionSetup`이 `AUTH_SUCCESS`로만 true가 됨 | content.ts:61, background.ts:76-82(주석) | **netlify 코드로 확인함:** 처음 설정하면 `NOTIONARY_NOTION_SETUP_COMPLETE`만 보냄(`notionary-netlify/app/routes/main.tsx:288-298`). 그래서 `/main`을 다시 열기 전까지 팝업이 켜지지 않음. 게다가 `extension_session` 경로(main.tsx:320-338)와 `extension-success.tsx:16`은 `hasNotionSetup` 없이 `AUTH_SUCCESS`를 보내서 `notionSetup`을 **false로 덮어씀**. 런타임에서 순서를 재현해 확인 |
| A2 | `onMessage`가 항상 `return true`인데 `sendResponse`를 부르지 않음 → content 콜백에 `lastError`가 생김 | background.ts:148, content.ts:46-55 | 확장을 로드한 뒤 content 콘솔에서 "message port closed" 로그 확인 |
| A3 | `error` 상태에 UI가 없음 → 로그아웃 버튼만 남는 막다른 화면 | App.tsx:200-308 | 네트워크를 끊고 검색해 화면 확인 |
| A4 | 저장 실패 시 `saveToNotion`이 `undefined`를 반환 → `saved`로 바뀐 뒤 `url.length`에서 크래시 | api.ts:74-80, App.tsx:155-156, :300 | `/notion` 요청을 DevTools에서 차단하고 저장 → 팝업이 하얘지는지 확인 |
| A5 | `setSession`의 `{error}`를 무시하고 저장된 user로 로그인 화면을 보여 줌. 토큰이 갱신돼도 `chrome.storage`의 session에 다시 쓰지 않아 점점 낡음 | App.tsx:81-82 | 만료된 session을 storage에 넣고 팝업 열기 |
| A6 | `onClicked` 안의 `if (popup)` 분기는 사실상 도달 불가(팝업이 설정되면 onClicked가 발생하지 않음) | background.ts:16-28 | 코드 리뷰로 확인 |
| A7 | 로그아웃 후 `window.close()` — 컨텍스트 메뉴로 연 탭에서도 탭이 닫히는지 | App.tsx:128 | 수동 확인 |
| A8 | 죽은 파일: `popup.js`, `src/test.html`, `src/assets/react.svg`, `public/hello_extensions.png`, `public/loading.json`(web_accessible로 노출) | — | 참조 0건 확인 완료. 삭제 여부만 결정 |
| A9 | 문서 불일치: README의 OpenAI 표기와 "컨텍스트 메뉴는 예정 기능" 문구, CLAUDE.md:37 "same-origin만 허용"(실제로는 보호 효과 없음) | README.md:39, :107, CLAUDE.md:37 | 문서 수정 대상으로 기록 |

---

## 2. 모듈 의존 관계 점검

### 확인된 사실
```
main.tsx → App.tsx → api.ts → supabaseClient.ts → @supabase/supabase-js
                    ├ App.styles.ts → styled-components
                    ├ interface.ts
                    └ supabaseClient.ts
background.ts, content.ts → 내부 import 없음(chrome 전역만 사용)
```
순환 의존은 없음.

### 점검 항목
| # | 항목 | 확인 방법 / 조치 후보 |
|---|---|---|
| D1 | 선언만 하고 쓰지 않는 의존성: `@lottiefiles/dotlottie-react`, `lottie-react`, `styled-reset`, `chrome-types`(`@types/chrome`와 중복) | 전체 검색으로 미사용 재확인 → 제거 후보 |
| D2 | `@types/styled-components`(v5)가 v6 자체 타입과 겹침 | 제거 후보 |
| D3 | `@types/node`를 선언하지 않았는데 vite.config.ts가 `path`/`__dirname`을 사용(간접 설치에 의존) | devDependency로 명시 |
| D4 | 경계에서 타입이 `any`로 흐름: `getDefinition`/`saveToNotion` 반환, `chrome.storage.local.get` 결과, `onMessage`의 message, `MessageEvent.data` | 반환 타입 명시와 런타임 검증(예: `Result` 가드) 도입 후보 |
| D5 | 메시지 타입 문자열(`AUTH_SUCCESS`, `NOTIONARY_*`)이 공용 정의 없이 literal로 중복됨(저장소 간에도 중복) | 공용 상수 모듈 후보. **주의:** content/background가 팝업과 공용 모듈을 import하면 Rollup이 공유 청크를 만들어 classic script인 `content.js`가 깨짐. 별도 처리가 필요 |
| D6 | 외부 서비스 하드코딩: functions URL(api.ts:9), demo JWT(api.ts:12-13), Supabase URL과 anon key(supabaseClient.ts:6-8), Netlify URL(background.ts:32, :42, :94, :101) | env(`import.meta.env`)로 옮길 후보 |
| D7 | `assetsInclude: ["**/*.json"]` — json을 import하면 데이터가 아니라 URL이 됨 | 필요성 확인 |

---

## 3. 테스트 현황 점검

### 확인된 사실
- 테스트·CI·git hook이 모두 없음. 테스트 라이브러리도 설치되어 있지 않음.
- `tsc -p tsconfig.app.json --noEmit`, `eslint .` 모두 통과. 다만 ESLint가 타입 정보 없는 `recommended`라서 `no-floating-promises`가 돌지 않음.
- `noUnusedLocals`/`noUnusedParameters`는 주석 처리돼 있지만 켜도 통과함.

### 점검 계획(우선순위순)
1. **정적 검사 강화(비용 최소):** `tseslint.configs.recommendedTypeChecked`와 unused 플래그를 켜고, 새로 나오는 경고 목록을 확보(§5e의 미처리 promise들이 잡힐 것으로 예상).
2. **순수 로직 단위 테스트(vitest):**
   - `resolveGate({session, notionSetup})` — background.ts:21-49와 :92-104의 중복 분기를 추출
   - `isTrustedAuthMessage(event, allowedOrigin)` — content.ts:24-57
   - `AUTH_SUCCESS` 저장 레코드 생성, 컨텍스트 메뉴의 단어 trim과 빈 값 처리
3. **`api.ts` 오류 경로:** axios mock으로 401/네트워크 오류/`data.data` 누락 시의 반환·throw 동작을 고정(A4 재현).
4. **App 컴포넌트 테스트(@testing-library/react + jsdom):** status 전이, error UI, `searchWord` 소비, 로그아웃 시 storage 정리와 `setPopup('')`.
5. **Playwright E2E:** `launchPersistentContext` + `--load-extension=dist`, `context.route`로 Edge Functions와 Netlify origin을 가짜로 응답 → auth handoff → storage → 검색/저장. 툴바 아이콘과 네이티브 컨텍스트 메뉴는 클릭할 수 없으므로 핸들러 단위 테스트로 보완.
6. **CI:** GitHub Actions에서 `tsc --noEmit`, `eslint`, `vitest` 실행.

### 테스트가 덮어야 할 오류 처리 공백
- `checkSession`/`checkSearchWord`/`handleLogout`에 catch가 없음(App.tsx:78-87, :110, :114-129) → 로딩이 멈추거나 로그아웃이 절반만 됨
- `synonyms`/`antonyms`가 배열이 아니면 `.map`에서 크래시(App.tsx:247, :257)
- axios timeout 없음, 중복 검색 방지 없음(App.tsx:166-174)
- `chrome.*` 콜백에서 `lastError`를 확인하지 않음(background.ts:4-9, :131-145), `openPopup` 미처리(:48)
- 팝업이 user를 못 불러오면 `searchWord`가 storage에 남음(background.ts:106-112)

---

## 4. 보안 위험 점검

### 확인된 위험(심각도순)
| # | 심각도 | 위험 | 위치 | 시나리오 |
|---|---|---|---|---|
| S1 | **높음** | 아무 웹사이트나 세션을 주입할 수 있음 | content.ts:32(`event.origin === window.location.origin`은 자기 자신과 비교), manifest.json:36-41(`<all_urls>`), background.ts:115-146(`sender` 검증 없음) | 공격자가 자기 실제 세션을 담아 `postMessage(NOTIONARY_AUTH_SUCCESS)`를 보내는 페이지를 만들면, 피해자는 방문만 해도 팝업이 공격자 계정으로 로그인됨 → 저장하는 단어가 공격자 Notion으로 감. 반복 덮어쓰기로 강제 로그아웃도 가능 |
| S2 | **높음(추정)** | `/notion`을 Supabase **demo 공개 키** + 클라이언트가 보낸 `userId`로 호출 | api.ts:12-13, :56-66 | 운영에서 저장이 된다면 `verify_jwt=false`일 수밖에 없음 → 누구나 curl로 남의 UUID를 넣어 그 사람의 Notion에 페이지를 쓸 수 있음(IDOR). 저장 내용(`data`)도 전부 클라이언트가 정함 |
| S3 | 중간 | `/gemini`에 인증이 없음 → 누구나 쓸 수 있는 LLM 프록시이자 비용 남용 통로 | api.ts:16-26 | 스크립트로 무제한 호출, 입력 길이 제한도 없음 |
| S4 | 중간 | session 토큰(refresh 포함)을 평문으로 `chrome.storage.local`에 저장. 기본 설정에서는 모든 탭의 content script가 읽을 수 있음 | background.ts:124-131, supabaseClient.ts:11(localStorage에도 사본) | content script 버그나 렌더러 침해 시 장기 계정 탈취 |
| S5 | 중간 | 권한 과다: `scripting`, `activeTab`, `identity`, `oauth2`, `tabs`는 미사용. `http(s)://*/*` host_permissions | manifest.json:7-24 | 공급망 침해 시 영향 범위가 커짐. 모든 사이트에 대한 권한 경고가 뜸 |
| S6 | 낮음 | 토큰과 세션을 콘솔에 로그(content.ts:30은 origin 검사보다 **먼저**, 모든 페이지에서 로그) | content.ts:30, background.ts:19, :129, api.ts:51-52 | 스크린샷이나 버그 리포트로 토큰 유출 |
| S7 | 낮음 | 확장 설치 여부 탐지(fingerprinting): `loading.json`을 web_accessible로 노출, `data-from-extension` 속성 | manifest.json:30-35, content.ts:19-21 | 사이트가 확장 설치 여부를 알아냄 |
| S8 | 낮음 | 로그아웃이 불완전함: `searchWord`가 남고, `signOut` 오류를 무시하고, Netlify 쪽 세션은 유지됨 | App.tsx:114-129, api.ts:85-87 | 다음 클릭 때 바로 재로그인될 수 있음 |
| S9 | 낮음 | 갱신된 refresh token을 storage에 다시 쓰지 않음 → 재사용 감지로 세션 전체가 폐기될 수 있음 | App.tsx:81 | 신뢰성과 보안 양쪽 문제 |
| S11 | **높음** | (netlify) OAuth 콜백이 access와 refresh 토큰을 URL 쿼리에 넣어 리다이렉트하고, `/main`이 그 쿼리의 세션을 검증 없이 `AUTH_SUCCESS`로 보냄 | `notionary-netlify/app/routes/auth.callback.tsx:70`, `main.tsx:320-338`, `extension-success.tsx:9-22` | ① 토큰이 브라우저 기록, Netlify 로그, Referer에 남음 ② 공격자가 `…/main?extension_session=<공격자 세션>` 링크를 보내면, Netlify에 로그인된 피해자의 **정상 origin**에서 주입이 일어남. S1의 origin 고정만으로는 막을 수 없음 |
| S12 | 확인 필요 | (netlify) `main.tsx` loader가 `notion.api_key`(Notion 통합 시크릿)를 select한 뒤 클라이언트로 내려보내는지 | `notionary-netlify/app/routes/main.tsx:31`, `:74`, `:110-115`(`notionApiKeyExists`로 고친 흔적), `:136`, `:285`(여전히 `notion?.api_key` 사용) | loader가 반환하는 값과 브라우저 응답 페이로드에서 키 노출 여부 확인 |
| S10 | 낮음 | 의존성: `npm audit --omit=dev` 8건. 런타임에 의미 있는 건 **axios**(1.10.0)뿐이고 나머지는 Node·빌드 전용 | package.json | axios 업그레이드 |

**안전하다고 확인된 부분:** `dangerouslySetInnerHTML`/`innerHTML`/`eval`을 쓰지 않고 Gemini 출력은 JSX 텍스트로만 렌더링. MV3 기본 CSP를 사용하고 `externally_connectable`이 없음. 하드코딩된 키는 모두 anon(공개용)이며 service-role 키는 없음. git 히스토리에서 제거된 비밀값도 없음.

### 저장소 밖에서 확인해야 할 질문(위험 확정에 필요)
1. **`/notion` 함수:** `verify_jwt` 설정, 사용자를 JWT와 `body.userId` 중 무엇으로 식별하는지, 운영에서 저장이 실제로 동작하는지(동작하면 S2 확정)
2. **`/gemini` 함수:** `verify_jwt`, rate limit, 입력 길이 제한
3. **Supabase:** 모든 public 테이블(특히 Notion 토큰 저장 테이블)의 RLS, JWT 만료와 refresh token 재사용 감지 설정
4. **notionary-netlify**(`~/Documents/notionary-netlify`, 로컬에서 읽을 수 있음):
   - 답이 나온 것: `targetOrigin`은 `window.location.origin`이라 안전함. `hasNotionSetup`은 `!!notion?.api_key`(main.tsx:136)
   - 남은 것: 서드파티 스크립트와 CSP, deploy preview가 공개돼 있는지, S11·S12
5. **Google Cloud:** manifest의 OAuth client ID(`963210109986-…`)가 쓰이는지

### 조치 방향(실행은 다음 단계)
- S1: `content_scripts.matches`와 origin 비교를 Netlify 정확한 origin 하나로 고정(`*.netlify.app`는 금지), background에서 `sender.id`/`sender.origin`/`frameId === 0` 검증. 더 근본적으로는 `externally_connectable` + `onMessageExternal`로 전환
- S11: URL로 세션을 넘기는 경로를 없앰. 서버 세션(쿠키)으로 `/main` loader에서 세션을 얻어 전달하고(이미 main.tsx:129-141 경로가 있음), 쿼리로 받은 세션은 무시. 사용자가 명시적으로 "확장 연결"을 확인하는 단계도 고려
- S2/S3: 사용자 `access_token`을 bearer로 보내고, `verify_jwt`를 켜고, 서버에서 JWT로 사용자 ID를 얻음
- S4(**확인 필요**): `@types/chrome`에는 `setAccessLevel`이 모든 StorageArea에 정의되어 있지만, Chrome에서 `storage.local`에도 실제로 적용되는지는 공식 문서와 런타임으로 확인해야 함. 적용되지 않으면 토큰을 `chrome.storage.session`으로 옮김(브라우저를 재시작할 때마다 다시 로그인해야 하는 트레이드오프)
- S5: 권한을 `contextMenus`, `storage`, Supabase host로 축소

---

## 5. 전체 점검 순서
1. **S1·S11 런타임 재현**(가장 심각하고 로컬에서 확인 가능). **평소 쓰는 Chrome 프로필에서 하지 않는다.** 성공하면 실제 로그인 세션이 덮어써지기 때문이다. 별도 Chrome 프로필이나 Playwright `launchPersistentContext`(`--load-extension=dist`)에서 진행한다.
   - S1: 임의 사이트(예: `https://example.com`) 콘솔에서 **더미 세션 객체**로 `window.postMessage({type:"NOTIONARY_AUTH_SUCCESS", session:{user:{id:"dummy"}}, hasNotionSetup:true}, location.origin)`을 실행
   - 판정: 서비스 워커 콘솔에서 `chrome.storage.local.get(['session','notionSetup'])`이 더미 값으로 바뀌고 `chrome.action.getPopup({})`이 `index.html`을 돌려주면 확정
   - S11: 같은 테스트 프로필에서 Netlify에 로그인한 상태로 `/main?extension_session=<더미 세션 URL 인코딩>`을 열어 같은 방식으로 판정
2. **저장소 밖 질문 1~3 답 확보** → S2/S3 확정 여부 결정(Edge Function 코드와 Supabase 대시보드). S12는 netlify loader 코드와 응답 페이로드로 확인
3. **A4(저장 실패 크래시), A3(error 막다른 화면)** 재현
4. 정적 검사 강화(§3-1) → 경고 목록 확보
5. 의존성 정리(D1~D3)와 axios 업그레이드 범위 결정
6. 테스트 인프라 도입(§3-2~6)

## 6. 검증 방법
- `npm run build` → `chrome://extensions`에서 `dist/`를 "압축해제된 확장 프로그램 로드"
- 서비스 워커와 팝업 DevTools에서 storage와 로그 확인. content script 로그는 대상 페이지의 DevTools에서 확인
- 팝업 DevTools의 Network 탭에서 `/notion`, `/gemini` 요청 차단 또는 헤더 확인
- 정적 검사: `npx tsc -p tsconfig.app.json --noEmit`, `npx eslint .`(현재 둘 다 통과가 기준선)
