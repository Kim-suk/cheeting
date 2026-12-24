# Realtime Chat MVP

FastAPI + PostgreSQL + Redis + WebSocket + React(Vite) 기반 실시간 채팅 프로젝트입니다.

기술 스택

- 백엔드: Python, FastAPI, SQLAlchemy, PostgreSQL, Redis, Uvicorn, WebSocket
- 프론트엔드: Node.js, React, Vite, JavaScript
- 인증: JWT, 일반 로그인, Google / Kakao / Naver OAuth

노트: 백엔드는 Node.js가 아니라 Python/FastAPI로 작성된 서버입니다. 프론트엔드는 React + Vite 환경에서 Node.js를 사용합니다.

현재 지원 기능:

- Google OAuth 로그인
- 일반 회원가입 / 일반 로그인
- bcrypt 72바이트 예외 방지
- JWT 기반 인증 통합
- 로그인 사용자만 채팅 접근 가능
- 1:1 채팅 / 그룹 채팅
- 이미지 업로드
- 읽음 표시 / 알림 / 채팅방 목록
- 채팅방 검색
- 한국시간 기준 메시지 시간 표시

## 실행 경로

- 프론트: `http://localhost:5173/login`
- 회원가입: `http://localhost:5173/signup`
- 채팅: `http://localhost:5173/chat`
- 백엔드 API: `http://localhost:8000/api`
- WebSocket: `ws://localhost:8000/ws/chat/{room_id}`

## 로컬 개발 실행 (Windows)

기술 스택에 맞춰 프론트엔드의 Vite 개발 서버와 백엔드의 FastAPI/Uvicorn 서버를 루트 프로젝트에서 함께 실행하도록 구성했습니다. 최초 1회만 의존성을 설치한 다음, 이후에는 아래 둘 중 하나로 실행할 수 있습니다.

- 프로젝트 루트에서 `npm start`
- 프로젝트 루트의 `start.bat` 더블클릭

`Ctrl+C`로 종료하면 두 서버가 함께 종료됩니다. 서버 중 하나가 오류로 종료되어도 나머지 서버를 함께 종료합니다.

### 최초 1회 설정

프로젝트 루트에서 프론트엔드 및 실행 도구 의존성을 설치합니다.

```powershell
npm install
npm install --prefix frontend
```

백엔드 가상환경과 패키지도 준비합니다.

```powershell
cd backend
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

`backend/.env.example`을 `backend/.env`로 복사한 뒤 로컬 설정을 입력합니다. 프론트엔드도 필요하면 `frontend/.env.example`을 `frontend/.env.local`로 복사합니다. `.env` 파일은 Git에서 제외됩니다.

`backend/.env`의 주요 설정은 다음과 같습니다.

- `DATABASE_URL`
- `REDIS_URL`
- `SECRET_KEY`
- `FRONTEND_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`
- `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`

설정 후 프로젝트 루트로 돌아와 `npm start` 또는 `start.bat`을 실행합니다. `start.bat`은 준비되지 않은 의존성을 감지하면 필요한 설정 안내를 표시합니다. 종료는 `Ctrl+C` 한 번이면 두 프로세스가 함께 종료됩니다.

실행 포트는 프론트엔드 `5173`, 백엔드 `8000`입니다. 백엔드는 기존처럼 `backend` 디렉터리를 작업 디렉터리로 실행합니다.

## Render + Supabase 배포

저장소 루트의 `render.yaml`은 Render Static Site(React/Vite)와 Free Web Service(FastAPI)를 정의합니다. 서비스는 Singapore 리전에 생성되며, GitHub 저장소에 연결하면 기본 브랜치의 Push마다 두 서비스가 자동 배포됩니다. React 경로는 `/index.html` rewrite로 새로고침을 지원하고, HTTPS 백엔드 주소에서 API와 `wss://` WebSocket URL을 구성합니다. CORS와 WebSocket Origin 검사는 `FRONTEND_URL`을 사용합니다. Render가 `realtime-chat-api.onrender.com` 도메인을 다른 이름으로 발급하면 Frontend의 `VITE_BACKEND_URL`을 실제 백엔드 HTTPS 주소로 바꾼 뒤 재배포하세요.

### 배포 전 GitHub 안전 점검

**현재 VS Code의 프로젝트 위치에서 Git 루트가 `C:\Users\82103`으로 확인되었습니다.** 이 경로에서 `git add .` 또는 Push를 하면 Chat 프로젝트 밖의 개인 파일까지 저장소에 포함할 수 있으므로 실행하지 마세요. 프로젝트 전용 GitHub 저장소를 clone한 별도 폴더를 VS Code에서 열고, 그 저장소 최상위에 Chat 프로젝트 파일만 두세요. 기존 프로젝트 파일을 복사할 때 `backend/.env`, `.venv`, `frontend/.env*`(예시 제외), `node_modules`, `uploads`는 복사하지 않습니다. 그 전용 저장소를 Render에 연결해야 합니다. `.gitignore`는 `.env*`, 가상환경, `node_modules`, 업로드 파일을 제외하고 `.env.example`만 포함합니다.

이미 비밀값을 GitHub에 Push한 적이 있다면 파일을 지우는 것만으로는 충분하지 않습니다. 해당 OAuth secret, DB 비밀번호, Supabase key를 폐기/재발급하고 Git 기록 정리도 해야 합니다.

### 단계별 설정

1. **Supabase PostgreSQL 생성**: 새 프로젝트를 만들고 Database의 연결 정보를 확인합니다. 기존 SQLAlchemy 모델 구조(users, chat_rooms, chat_room_members, messages, message_reads, notifications, hidden_users)를 유지합니다. Render에서 접근할 URL은 Supabase의 **Session pooler**를 우선 사용하고, 연결 문자열의 scheme은 `postgresql://`여도 됩니다. 백엔드가 `psycopg` 드라이버 형식으로 변환합니다. DB 비밀번호가 URL에 포함되므로 `DATABASE_URL`은 Render 대시보드 비밀 환경변수로만 입력합니다.
2. **(파일 업로드 보존) Supabase Storage 준비**: `chat-uploads`라는 Public bucket을 만들고 Project URL과 `service_role` secret key를 준비합니다. 파일은 백엔드가 Storage로 업로드하고 기존 메시지의 URL 필드에 공개 URL을 저장합니다. 따라서 공개 URL을 아는 사용자는 파일을 열 수 있으니 민감한 파일을 올리지 마세요. Service role key는 백엔드 Render 환경변수에만 둡니다. 해당 키는 RLS를 우회할 수 있으므로 브라우저/Vite 변수에 절대 넣지 마세요.
3. **GitHub에 프로젝트 Push**: `render.yaml`이 GitHub 저장소 최상위에 있어야 합니다. Push할 때 `.env`, 가상환경, `node_modules`, 기존 업로드 파일이 포함되지 않았는지 확인합니다.
4. **Render Blueprint 생성**: Render 대시보드에서 New → Blueprint로 해당 저장소와 기본 브랜치를 연결하고 `render.yaml`을 적용합니다. 백엔드는 Free Web Service, 프론트는 무료 Static Site로 생성됩니다. 두 서비스의 `autoDeployTrigger: commit` 설정으로 이후 Push마다 자동 배포됩니다.
5. **운영 환경변수 입력**: 백엔드 서비스의 Environment에서 `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GOOGLE_CLIENT_ID/SECRET`, `KAKAO_CLIENT_ID/SECRET`, `NAVER_CLIENT_ID/SECRET`을 입력합니다. `SECRET_KEY`는 Render가 생성합니다. `FRONTEND_URL`과 `BACKEND_URL`은 Blueprint 참조로 설정됩니다. Frontend 서비스의 `VITE_BACKEND_URL`은 백엔드 외부 HTTPS 호스트를 가리켜야 하며 `render.yaml`에서 참조합니다. 생성 URL이 다르면 각 Render 서비스 대시보드에서 실제 주소로 갱신 후 재배포하세요.
6. **OAuth 제공자 콘솔 수정**: 백엔드는 `BACKEND_URL`을 기준으로 OAuth 콜백 URL을 구성합니다. Render가 생성한 백엔드 호스트를 사용해 아래 URL을 Google, Kakao, Naver 앱 설정에 각각 등록합니다. 도메인/경로가 정확히 일치해야 합니다.
	- Google redirect URI: `https://<백엔드-호스트>/api/auth/google/redirect`
	- Kakao redirect URI: `https://<백엔드-호스트>/api/auth/kakao/redirect`
	- Naver callback URL: `https://<백엔드-호스트>/api/auth/naver/redirect`
	- Kakao 웹 플랫폼과 Naver 서비스 URL에는 Render 프론트엔드 origin도 등록합니다. Google OAuth 동의 화면이 테스트 상태라면 테스트 사용자를 추가해야 합니다.
7. **검증**: 프론트엔드의 `/login` 및 `/signup`, 일반 회원가입/로그인, 각 OAuth 로그인, 방 생성, 메시지/읽음 처리, WebSocket 재접속, 이미지/파일 업로드를 확인합니다. API는 `https://<백엔드-호스트>/health`에서 확인합니다.

### 기존 DB 데이터와 무료 플랜 한계

- 앱 시작 때 SQLAlchemy `create_all()`과 보완용 PostgreSQL DDL이 실행되어 새 Supabase DB에 테이블을 생성합니다. 이는 기존 로컬 데이터의 자동 이전은 아닙니다. 기존 사용자/채팅을 유지하려면 배포 전에 별도 백업·덤프 후 Supabase로 복원하고 테이블/enum을 확인하세요.
- Render Free Web Service는 15분 동안 유입 트래픽이 없으면 sleep하고, 다음 접속에서 다시 깨어나는 데 약 1분이 걸릴 수 있습니다. WebSocket이 끊길 수 있고 다중 인스턴스/항상 켜짐을 보장하지 않습니다. 프론트는 연결 재시도를 하지만 무중단 실시간 서비스 용도는 아닙니다.
- Render 무료 서비스의 파일시스템은 재배포·재시작·sleep 시 사라집니다. 따라서 production 업로드는 Supabase Storage 환경변수와 bucket 설정을 해야 유지됩니다. Storage 미설정 시 로컬 개발 파일 저장만 사용됩니다.
- Render는 workspace당 월 750 무료 인스턴스 시간을 공유하며, 무료 백엔드는 0.1 CPU / 512 MB입니다. 무료 사용량/제한은 변경될 수 있으므로 Render 대시보드의 현재 사용량을 확인하세요.
- Supabase Free는 현재 DB 500 MB, Storage 1 GB, egress 5 GB 수준이며 1주간 비활성 프로젝트가 pause될 수 있습니다. 무료 플랜에는 자동 백업이 제한적이므로 중요한 데이터는 별도로 백업하세요. 최신 수치는 [Render Free 제한](https://render.com/docs/free)과 [Supabase 요금제](https://supabase.com/pricing)를 확인하세요.

### 환경 분리 및 비밀값

- **LOCAL**: 비밀/개인 설정은 `backend/.env`, Vite 공개 URL은 `frontend/.env.local`에서 관리합니다. 템플릿은 각 `.env.example`을 참고합니다. 기존에 사용하던 ngrok 주소는 로컬 URL로 초기화했습니다. Vite는 backend 환경 파일을 읽지 않습니다.
- **PRODUCTION**: Render Dashboard의 Environment가 설정의 기준입니다. `render.yaml`에는 secret 값을 넣지 않고 비밀 항목을 `sync: false`로 선언합니다. `VITE_*` 변수는 정적 빌드 결과에 들어가므로 공개 백엔드 URL만 허용하고 secret은 절대 넣지 않습니다.
- GitHub Push 전에 `git status`와 staged 파일 목록에서 `.env`, 키, DB URL, 업로드 파일이 없는지 확인하세요. 운영 키는 GitHub Actions/Git 파일이 아니라 Render 환경변수에 입력합니다.

## 인증 API

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/google`
- `GET /api/auth/google/callback`
- `GET /api/auth/google/redirect`
- `GET /api/auth/me`
- `POST /api/auth/logout`

Google, Kakao, Naver OAuth와 일반 로그인 모두 같은 JWT 응답 형식을 사용합니다. 각 provider의 Client ID/Secret은 백엔드 환경변수에서 읽습니다.

## 일반 로그인 계정

`users` 테이블에 아래 필드가 사용됩니다.

- `oauth_provider`: `google` 또는 `local`
- `oauth_id`: Google 계정은 Google subject, 일반 계정은 `local:{email}`
- `password_hash`: 일반 로그인 사용자 비밀번호 해시
- `is_active`: 활성 여부

기존 DB를 이미 만들었다면 앱 시작 시 `users` 테이블에 `password_hash`, `is_active` 컬럼을 자동 보완합니다.

비밀번호는 다음 제한을 가집니다.

- 8자 이상 32자 이하
- UTF-8 기준 72바이트 이하
- 서버와 프론트 모두 동일하게 검사

## 프론트 인증 흐름

- `/login`, `/signup`, `/chat` 경로를 사용합니다.
- 토큰만 보는 것이 아니라 `/api/auth/me`로 실제 로그인 상태를 확인합니다.
- 인증 실패 시 `/login`으로 리다이렉트합니다.
- 회원가입 성공 시 자동 로그인 후 `/chat`으로 이동합니다.
- Google 로그인 후에도 같은 방식으로 `/chat`에 진입합니다.
- 로그인 / 회원가입 화면에는 overlay 기반 안내 패널과 소셜 원형 아이콘 버튼 UI가 적용됩니다.

## 검증

아래를 확인했습니다.

- `python -m compileall backend/app`
- `python -c "from app.main import app; print(app.title)"`
- `npm run build`
