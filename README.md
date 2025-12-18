# SEO-i: Digital Twin Content Studio

![Version](https://img.shields.io/badge/version-1.5.0-97A07C?style=flat-square)
![Status](https://img.shields.io/badge/status-Live-success?style=flat-square)
![Stack](https://img.shields.io/badge/stack-React%20%7C%20Supabase%20%7C%20Gemini-blue?style=flat-square)

**"완벽함은 지루합니다. 우리는 매력적인 불완전함을 복제합니다."**

SEO-i는 사용자의 문체와 지식을 학습하여 디지털 트윈(Digital Twin)을 생성하고, 블로그, SNS, 영상 스크립트 등 나만의 고유한 톤앤매너를 가진 콘텐츠를 작성하는 **AI 에이전트 서비스**입니다.

단순한 문장 생성을 넘어, 사용자의 **경험(Episode)**을 맥락으로 사용하고 **확률적 변칙(Stochastic Variance)**을 주입하여 '사람 냄새' 나는 글을 완성합니다.

---

## ✨ 핵심 기능 (Key Features)

<<<<<<< HEAD
### 🗺️ 콘텐츠 기획소 (Content Planner)
- **캠페인 관리**: 단발성 글쓰기가 아닌, 하나의 주제(Mother Topic)에서 파생되는 여러 콘텐츠(Baby Nodes)를 트리 구조로 관리합니다.
- **Strategic Tree**: 블로그 글 하나를 기반으로 인스타, 링크드인, 유튜브 대본을 유기적으로 연결하여 기획합니다.
- **Calendar View**: 발행 일정을 시각적으로 관리하고 진행 상태(Draft, Completed)를 추적합니다.

### 🎭 페르소나 (Persona DNA)
- **다중 자아 관리**: 업무용(전문적), 개인용(친근함), 크리에이터용(유머러스) 등 목적에 맞는 여러 페르소나를 생성합니다.
- **스타일 분석 (Stochastic Variance)**: 사용자가 업로드한 글을 분석하여 문체, 어조, 문장 호흡, 자주 쓰는 단어 등 '스타일 DNA'를 추출합니다. 단순 평균이 아닌 인간적인 불규칙성(Variance)까지 모방합니다.

### 🧠 지식 베이스 (Knowledge Base)
- **RAG (Retrieval-Augmented Generation)**: PDF, Word, URL 등을 업로드하면 AI가 이를 학습하여 글감으로 활용합니다.
- **자동 분류**: 학습용(Style)과 참조용(Knowledge)으로 데이터를 구분하여 처리합니다.
- **스마트 파싱**: 웹페이지 URL 입력 시 본문 내용만 깔끔하게 추출하여 학습합니다.

### ✍️ 콘텐츠 생성 (Generation Engine)
- **Zen Mode 에디터**: 주제만 입력하면 학습된 스타일로 초안을 작성합니다.
- **ACE Mode (Agentic Workflow)**: 단순 생성을 넘어 **작성(Writer) → 비평(Critic) → 수정(Refine)** 3단계 에이전트 워크플로우를 통해 고품질 글을 완성합니다. (Pro 플랜 이상)
- **Long-Form Writer**: 기획 → 목차 → 집필 → 편집의 4단계 프로세스로 긴 호흡의 블로그/아티클을 작성합니다.

### 🔄 OSMU 스튜디오 (One Source Multi Use)
- 작성된 하나의 글을 클릭 한 번으로 **인스타그램, 링크드인, 스레드, 유튜브 스크립트** 등 다양한 포맷으로 변환합니다.
- 각 플랫폼의 문법(해시태그, 줄바꿈, 어조)에 맞춰 내용을 구조적으로 재설계합니다.

### 🏢 Enterprise & Developer
- **Connect Console**: Webhook 및 API Key를 발급하여 외부 시스템(Zapier 등)과 연동합니다.
- **Admin Dashboard**: 사용자 피드백(NPS) 및 서비스 상태를 모니터링합니다.
- **Paddle Payments**: 글로벌 결제 및 구독 라이프사이클 관리 (V2 Billing).

---

## 🛠 기술 스택 (Tech Stack)

### Frontend
- **Framework**: React 18, Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Editor**: Tiptap (Headless WYSIWYG)
- **State**: React Context API

### Backend & AI
- **AI Engine**: Google Gemini API (`gemini-3-pro-preview`, `gemini-2.5-flash`)
- **Database**: Supabase (PostgreSQL + PgVector)
- **Auth**: Supabase Auth (Email, Social)
- **Edge Functions**: Deno (Supabase Functions for Security & Proxy)

### Infrastructure
- **Hosting**: Cloudflare Pages / Workers
- **Storage**: Supabase Storage (Image/File Assets)
- **Payments**: Paddle Billing V2

---

## 📦 설치 및 실행 (Getting Started)

### 1. 환경 변수 설정
프로젝트 루트에 `.env` 파일을 생성하고 다음 변수를 설정하세요.

```env
# Client-side Keys (Vite)
API_KEY=your_gemini_api_key
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_PADDLE_CLIENT_TOKEN=your_paddle_token_live_or_test
```

### 2. 패키지 설치
```bash
npm install
```

### 3. 개발 서버 실행
```bash
npm run dev
```

---

## 🔐 보안 및 데이터 정책

- **Local Key Storage**: 사용자가 입력한 커스텀 API Key(BYOK)는 브라우저 로컬 스토리지에 암호화(AES)되어 저장됩니다.
- **Secure Hash**: 서버 측 API Key 인증은 SHA-256 해싱을 통해 안전하게 검증됩니다.
- **Zero Training**: 입력된 데이터는 AI 모델 학습에 사용되지 않습니다 (API Privacy Policy 준수).
- **Auto Wipe**: 구독 만료 시 유예 기간(7일) 후 데이터가 영구 삭제되는 라이프사이클 정책이 적용됩니다.

---

## 📜 라이선스 (License)

This project is proprietary software of **Humanerd**.
>>>>>>> 641a54e (feat: add Microsoft Clarity integration (VITE_CLARITY_ID) and README instructions)
This project is proprietary software of **Humanerd**.

## 설치 및 실행 (간단 요약)

1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Microsoft Clarity 행동분석 적용

1. 프로젝트에 Clarity를 활성화하려면 Vite 환경변수에 `VITE_CLARITY_ID`를 설정하세요. 예: `.env.local` 파일에

   VITE_CLARITY_ID=your-clarity-project-id

2. 의존성 설치 후 개발 서버를 재시작하세요:

   ```bash
   npm install
   npm run dev
   ```

3. `App.tsx`에서 앱 시작 시 `VITE_CLARITY_ID`가 설정되어 있으면 Clarity를 동적으로 불러와 자동으로 초기화합니다.

