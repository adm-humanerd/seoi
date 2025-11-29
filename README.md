# SEO-i: Digital Twin Content Studio

SEO-i는 사용자의 기존 콘텐츠를 학습하여 문체와 스타일을 복제(Digital Twin)하고, 블로그, SNS, 영상 스크립트 등 나만의 톤앤매너를 가진 새로운 콘텐츠를 생성하는 AI 도구입니다.

## 🚀 주요 기능 (Features)

### 1. 페르소나 관리 (Persona Management)
- 업무용, 개인용, SNS용 등 다양한 자아(Persona)를 생성하고 관리할 수 있습니다.
- 각 페르소나별로 고유한 스타일 DNA(문체, 어조, 구조)를 가집니다.

### 2. 지식 베이스 (Knowledge Base)
- **소스 학습**: PDF, DOCX, PPTX 파일이나 블로그/뉴스 URL을 업로드하여 스타일과 지식을 학습합니다.
- **자동 분류**: 학습용(Style)과 참조용(Knowledge)으로 데이터를 구분하여 처리합니다.

### 3. 스타일 DNA 분석 (Style Analysis)
- 업로드된 소스를 바탕으로 사용자의 글쓰기 패턴을 심층 분석합니다.
- **분석 항목**: 어조(Tone), 키워드, 문장 구조(Rhythm), 타겟 독자, 핵심 가치관 등 4단계 분석 프레임워크 적용.

### 4. 콘텐츠 생성 (Content Generation)
- **Zen Mode 에디터**: 주제만 입력하면 학습된 스타일로 초안을 작성합니다.
- **다양한 포맷**: 블로그, 인스타그램, 링크드인, X(트위터), 유튜브 대본, 이메일 등 지원.
- **OSMU (One Source Multi Use)**: 작성된 글을 다른 플랫폼 포맷으로 즉시 변환.

### 5. 긴 글 작가 (Long-Form Writer)
- 호흡이 긴 블로그 글을 체계적으로 작성하는 4단계 프로세스 제공.
- 기획(Topic) -> 목차(Outline) -> 집필(Generation) -> 편집(Review).

### 6. 스마트 에디터 (Smart Editor)
- **Tiptap 기반**: 노션(Notion) 스타일의 '/' 슬래시 커맨드 지원.
- 이미지 업로드, 서식 지정, 마크다운 지원.

## 🛠 기술 스택 (Tech Stack)

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS
- **AI Engine**: Google Gemini API (`gemini-3-pro-preview`, `gemini-2.5-flash`)
- **Database & Auth**: Supabase
- **Payments**: Paddle V2
- **Editor**: Tiptap
- **Deployment**: Cloudflare Pages / Workers

## 📦 설치 및 실행 (Getting Started)

### 1. 환경 변수 설정 (.env)
프로젝트 루트에 `.env` 파일을 생성하고 다음 변수를 설정하세요.

```env
# Google Gemini API Key
API_KEY=your_gemini_api_key

# Supabase Configuration
SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_supabase_anon_key

# Paddle Payment (Optional for billing features)
PADDLE_CLIENT_TOKEN=your_paddle_client_token
```

### 2. 패키지 설치
```bash
npm install
```

### 3. 개발 서버 실행
```bash
npm run dev
```

## 📁 프로젝트 구조

```
/
├── src/
│   ├── components/    # 재사용 가능한 UI 컴포넌트
│   ├── contexts/      # Auth, Subscription 등 전역 상태 관리
│   ├── pages/         # 라우트 페이지
│   ├── services/      # API 통신 (Gemini, Supabase, Paddle)
│   ├── utils/         # 유틸리티 함수
│   ├── types.ts       # TypeScript 타입 정의
│   ├── App.tsx        # 메인 앱 컴포넌트 & 라우팅
│   └── index.tsx      # 진입점
├── index.html         # HTML 템플릿
└── ...config files
```

## 🔐 보안 및 데이터

- **암호화**: 사용자의 커스텀 API Key는 브라우저 로컬 스토리지에 암호화되어 저장됩니다.
- **데이터 보존**: 구독 만료 시 유예 기간(7일) 후 데이터가 영구 삭제되는 정책이 적용되어 있습니다.

## License

This project is proprietary software of Humanerd.
