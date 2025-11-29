# Solid AI Chatbot

Solid Pod 기반의 AI 챗봇 애플리케이션입니다. Ollama를 통해 로컬 LLM과 대화하고, 대화 기록을 Solid Pod에 안전하게 저장합니다.

## 주요 기능

- **Solid OIDC 인증** - Inrupt Identity Provider를 통한 분산 신원 인증
- **AI 채팅** - Ollama 기반 로컬 LLM (gemma3:12b)과 실시간 스트리밍 대화
- **채팅 히스토리 저장** - 대화 기록을 사용자의 Solid Pod에 저장
- **세션 관리** - 여러 대화 세션 생성, 불러오기, 삭제

## 사전 요구사항

- Node.js 18+
- [Ollama](https://ollama.ai/) 설치
- [Inrupt Pod](https://start.inrupt.com/) 계정 (선택사항 - 로그인 시 필요)

## 설치

```bash
npm install
```

## 환경 변수 설정

`.env.example`을 복사하여 `.env` 파일을 생성합니다:

```bash
cp .env.example .env
```

환경 변수:

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `VITE_SOLID_IDENTITY_PROVIDER` | Solid OIDC Provider URL | `https://login.inrupt.com` |
| `VITE_OLLAMA_HOST` | Ollama API 서버 주소 | `http://localhost:11434` |
| `VITE_OLLAMA_MODEL` | 사용할 LLM 모델 | `gemma3:12b` |

## Ollama 설정

```bash
# Ollama 실행
ollama serve

# gemma3:12b 모델 다운로드
ollama pull gemma3:12b
```

## 실행

```bash
# 개발 서버 실행
npm run dev

# 프로덕션 빌드
npm run build

# 빌드 결과물 미리보기
npm run preview
```

개발 서버는 http://localhost:3000 에서 실행됩니다.

## 프로젝트 구조

```
src/
├── components/          # React UI 컴포넌트
│   ├── Chat.tsx         # 메인 채팅 컴포넌트
│   ├── ChatInput.tsx    # 메시지 입력
│   ├── ChatMessage.tsx  # 메시지 표시
│   ├── LoginButton.tsx  # 로그인/로그아웃 버튼
│   └── SessionList.tsx  # 대화 세션 목록
├── services/
│   ├── ollamaService.ts   # Ollama API 통신
│   ├── solidAuth.ts       # Solid OIDC 인증
│   └── solidStorage.ts    # Solid Pod 데이터 저장
├── hooks/
│   └── useSolidAuth.ts    # 인증 상태 관리 훅
├── types/
│   └── index.ts           # TypeScript 타입 정의
├── App.tsx
├── App.css
└── main.tsx
```

## Solid Pod 데이터 구조

로그인 시 사용자의 Pod에 다음과 같은 구조로 데이터가 저장됩니다:

```
{pod-url}/
└── ai-chatbot/
    ├── sessions.ttl        # 세션 목록
    ├── session-{id}.ttl    # 개별 대화 기록
    └── ...
```

## 기술 스택

- **Frontend**: React, TypeScript, Vite
- **AI**: Ollama (gemma3:12b)
- **Storage**: Solid Pod (Inrupt)
- **Auth**: Solid OIDC

## 라이선스

ISC
