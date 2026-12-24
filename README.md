# Notionary 📖

**Notionary**는 영어 단어를 검색하면 한국어 뜻, 발음 기호, 예문, 동의어·반의어를 보여 주고, 클릭 한 번으로 내 Notion 단어장에 저장해 주는 Chrome 확장 프로그램입니다. 웹페이지에서 모르는 단어를 드래그해 우클릭하면 바로 검색할 수도 있습니다.

## 🎬 데모 영상

[![Notionary 데모 영상](https://img.youtube.com/vi/HL1fo7SrIms/hqdefault.jpg)](https://www.youtube.com/watch?v=HL1fo7SrIms)

## 📦 설치

Chrome 웹 스토어에는 아직 등록하지 않았습니다. GitHub Releases에서 빌드된 파일을 받아 설치합니다.

> ⚠️ 공모전 제출용 버전이라 무료 AI API(Gemini)를 사용합니다. 짧은 시간에 여러 번 검색하면 사용량 제한에 걸려 검색이 실패할 수 있으니, 이때는 잠시 후 다시 시도해 주세요.

1. [Releases 페이지](https://github.com/ppnavillera/notionary/releases/latest)에서 Assets의 `.zip` 파일을 내려받아 압축을 풉니다.
2. Chrome 주소창에 `chrome://extensions`를 입력해 이동합니다.
3. 오른쪽 위의 **개발자 모드**를 켭니다.
4. **압축해제된 확장 프로그램 로드**를 누르고, 압축을 푼 폴더(`manifest.json`이 들어 있는 폴더)를 선택합니다.
5. 툴바의 퍼즐 아이콘에서 Notionary를 고정해 두면 편합니다.

> 압축을 푼 폴더를 지우거나 옮기면 확장 프로그램이 동작하지 않습니다.

> Chrome 127 이상이 필요합니다. 이전 버전에서 업데이트했다면 아이콘을 눌러 **한 번 다시 로그인**해야 합니다.

## 🎯 사용 방법

### 1. 처음 설정하기

1. 툴바의 Notionary 아이콘을 클릭하면 설정용 웹페이지가 열립니다.
2. **Google 계정으로 로그인**합니다.
3. 페이지의 단계별 안내에 따라 Notion을 연결합니다.
   - Notion Integration을 만들고 **API 키**(`ntn_`으로 시작)를 입력합니다.
   - 단어를 저장할 Notion 페이지를 Integration에 연결한 뒤, 그 **페이지 URL**을 입력합니다.
4. 설정이 끝나면 아이콘을 클릭할 때 검색 팝업이 바로 열립니다.

### 2. 단어 검색하기

- **팝업에서 검색**: 아이콘을 클릭하고 단어를 입력한 뒤 **Search**를 누릅니다.
- **웹페이지에서 바로 검색**: 단어를 드래그한 뒤 우클릭하여 **Notionary에서 '단어' 검색하기**를 선택하면, 새 탭에서 검색 결과가 열립니다.
- 결과가 마음에 들지 않으면 **Retry**로 다시 검색할 수 있습니다.

### 3. Notion에 저장하기

- 검색 결과에서 **Save**를 누르면 연결한 페이지 아래의 단어장 데이터베이스에 한 줄로 추가됩니다. 데이터베이스가 없으면 처음 저장할 때 자동으로 만들어집니다.
- 저장이 끝나면 해당 Notion 페이지 링크를 열거나 복사할 수 있습니다.

## ✨ 주요 기능

### 🔍 AI 단어 검색

- Gemini가 영어 단어의 한국어 뜻을 정리
- 영국식(RP) 발음 기호 (IPA)
- 최대 두 가지 뜻 (Definition 1, Definition 2)
- 실제 사용 예문
- 동의어(Synonyms)·반의어(Antonyms) 태그

### 🖱️ 우클릭 검색

- 웹페이지에서 선택한 텍스트를 우클릭 메뉴로 바로 검색
- 새 탭에서 검색이 자동으로 실행됨

### 📝 Notion 연동

- 검색한 단어를 내 Notion 데이터베이스에 저장
- 저장된 Notion 페이지로 바로 이동하거나 링크 복사

### 🔐 간편한 로그인

- Google OAuth 로그인 (Supabase Auth)
- 로그인 상태를 Chrome 스토리지에 유지

## 🏗️ 시스템 구성

Notionary는 세 개의 저장소로 이루어져 있습니다.

| 저장소 | 역할 |
| --- | --- |
| [notionary](https://github.com/ppnavillera/notionary) (이 저장소) | Chrome 확장 프로그램: 검색 팝업, 우클릭 메뉴 |
| [notionary-netlify](https://github.com/ppnavillera/notionary-netlify) | 웹앱: Google 로그인, Notion 연결 설정 |
| [EnKoExtension](https://github.com/ppnavillera/EnKoExtension) | Supabase Edge Functions: Gemini 단어 검색(`/gemini`), Notion 저장(`/notion`) |

## 🛠️ 기술 스택

### Extension

- **React** 19 + **TypeScript**
- **Styled Components**
- **Vite** (popup, service worker, content script를 각각 빌드)
- **Chrome Manifest V3**: Service Worker, Content Script, Context Menus

### Backend & Services

- **Supabase**: 인증, 데이터베이스, Edge Functions (Deno)
- **Google Gemini API**: 단어 뜻 생성
- **Notion API**: 단어장 저장

## 💻 직접 빌드하기

```bash
npm install
npm run build   # dist/ 폴더에 결과물 생성하고 검사
npm run lint
npm test
```

빌드한 뒤 위 [설치](#-설치) 4단계에서 `dist` 폴더를 선택하면 됩니다. 코드를 고쳐 다시 빌드했다면 `chrome://extensions`의 Notionary 카드에서 새로고침 버튼을 누릅니다.

> `npm run dev`로 띄운 Vite 서버에서는 `chrome.*` API를 쓸 수 없어 대부분의 기능이 동작하지 않습니다.

## 📁 프로젝트 구조

```
public/
└── manifest.json           # 확장 프로그램 설정 (Manifest V3)
src/
├── config.ts               # 웹앱·Supabase 주소
├── types.ts                # 검색 결과 타입과 검사, 오류 타입
├── messages.ts             # 웹앱 ↔ 확장 메시지 형식
├── gate.ts                 # 아이콘 클릭 시 열 화면 결정
├── background.ts           # Service Worker: 아이콘, 우클릭 메뉴, 로그인 정보 저장
├── content.ts              # Content Script: 웹앱의 로그인 결과 전달
├── lib/                    # Supabase 클라이언트, Edge Function 호출
├── popup/                  # 팝업 화면 (React)
└── assets/                 # 이미지
scripts/check-dist.mjs      # 빌드 결과 검사
vite.config.ts              # 팝업·Service Worker 빌드
vite.content.config.ts      # Content Script 단독 빌드
```

## 🔮 향후 개발 예정 기능

### 🔄 Advanced Retry System

지금의 단순한 재시도 기능을 개선해, 이전 응답과 다른 새로운 정의를 제공할 예정입니다.

- 이전 검색 결과 기록 저장
- Retry 시 다른 정의나 다른 관점의 설명 요청
- 검색 히스토리 기반 학습 개선
- 사용자별 맞춤형 정의 제공

### 📊 Learning Analytics

- 검색한 단어들의 통계 및 학습 진도 추적
- 복습이 필요한 단어 추천 시스템
- 학습 성과 시각화 대시보드

### 🌐 Multi-language Support

- 한국어-영어 뿐만 아니라 다양한 언어 쌍 지원
- 언어별 발음 가이드 제공

## 📝 개인 프로젝트

이 프로젝트는 개인 학습과 개발 목적으로 만들어진 프로젝트입니다.

## 🔗 관련 링크

- [Supabase](https://supabase.com/) - Backend as a Service
- [Notion API](https://developers.notion.com/) - Note-taking integration
- [Chrome Extensions](https://developer.chrome.com/docs/extensions/) - Browser extension development
- [Gemini API](https://ai.google.dev/) - AI-powered definitions

---

**Notionary**와 함께 더 스마트한 언어 학습을 시작해보세요! 🚀
