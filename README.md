# Realtime Chat MVP

FastAPI + PostgreSQL + WebSocket + React(Vite) 기반 실시간 채팅 프로젝트입니다.

기술 스택

- 백엔드: Python, FastAPI, SQLAlchemy, PostgreSQL, Uvicorn, WebSocket
- 프론트엔드: Node.js, React, Vite, JavaScript
- 인증: JWT, 일반 로그인, Google / Kakao / Naver OAuth

노트: 백엔드는 Node.js가 아니라 Python/FastAPI로 작성된 서버입니다. 프론트엔드는 React + Vite 환경에서 Node.js를 사용합니다.

현재 지원 기능:

- Google, Kakao, Naver OAuth 로그인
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
- `BACKEND_URL`, `FRONTEND_EXTRA_URLS`
- `SECRET_KEY`
- `FRONTEND_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`
- `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`

설정 후 프로젝트 루트로 돌아와 `npm start` 또는 `start.bat`을 실행합니다. `start.bat`은 준비되지 않은 의존성을 감지하면 필요한 설정 안내를 표시합니다. 종료는 `Ctrl+C` 한 번이면 두 프로세스가 함께 종료됩니다.

실행 포트는 프론트엔드 `5173`, 백엔드 `8000`입니다. 백엔드는 기존처럼 `backend` 디렉터리를 작업 디렉터리로 실행합니다.

기존 backend/.env의 운영 주소를 보존하려면 backend/.env.local에 두 주소와 세 Redirect URI만 예시 파일의 localhost 값으로 설정하세요. 같은 키는 프로세스 환경변수, .env.local, .env 순으로 우선합니다. DB는 별도 지정하지 않으면 기존 연결을 사용합니다.

### DB 스키마 확인과 변경

API 시작 시 테이블, 컬럼, NULL 허용 여부, 필수 PostgreSQL enum 값을 읽기 전용으로 확인합니다. 검증이 실패하면 서버가 시작되지 않습니다. 재배포 시 스키마 변경 명령을 실행할 필요가 없습니다.

1. `backend`에서 `python -m app.db.migrate --check`로 현재 연결 대상의 스키마를 확인합니다.
2. 빈 개발 DB를 준비하거나 구버전 DB의 변경이 필요할 때만 대상 DB와 `app/db/migrate.py`를 검토합니다. 운영 DB 변경은 백업과 승인 후 진행합니다.
3. 변경할 때만 `python -m app.db.migrate --apply`를 별도로 실행합니다. 새 테이블 생성과 기존 버전의 누락된 컬럼·enum 보완을 한 트랜잭션에서 수행합니다. 잠금 대기는 이 작업에서만 5초로 제한합니다. 실패하면 변경을 롤백하므로 원인을 확인한 후 다시 진행합니다.
4. `--check` 통과 후 API를 시작합니다. Render의 빌드 및 시작 명령에는 `--apply`를 넣지 않습니다.

## 채팅방 꾸미기

톱니바퀴 → 채팅방 꾸미기에서 테마, 배경, 내 말풍선과 상대 말풍선의 색상 및 글자색, 글꼴, 글자 크기를 미리 보고 저장합니다. 채팅방을 연 상태에서는 ‘현재 방만’을 선택해 별도로 지정할 수 있습니다. 해당 방에서 ‘전체 설정 따르기’를 누르고 저장하면 방별 설정이 해제됩니다.

배경 이미지는 10MB 이하의 JPG, PNG, WebP 파일을 선택하세요. 미리보기에서 확인한 후 저장합니다. 사진은 브라우저에서 축소하며 공개 채팅 첨부파일로 업로드하지 않습니다. ‘이미지 제거’ 후 저장하면 배경색만 표시됩니다.

설정은 현재 사이트의 브라우저 저장소에 계정별로 저장합니다. 다른 사람의 화면에는 영향을 주지 않으며, 기기나 사이트 주소가 달라지면 자동으로 동기화되지 않습니다. 브라우저의 사이트 데이터를 삭제하면 사진과 설정도 사라집니다. 글꼴은 기기에 설치된 종류에 따라 다르게 표시될 수 있습니다.

## 기존 Render Blueprint 재배포

### 환경변수

| 서비스 | 키 | 값 또는 관리 방법 |
| --- | --- | --- |
| realtime-chat-web | VITE_BACKEND_URL | https://realtime-chat-api-roxp.onrender.com |
| realtime-chat-api | APP_ENV / PYTHON_VERSION | production / 3.12.8 |
| API | FRONTEND_URL | https://realtime-chat-web-2m1n.onrender.com |
| API | FRONTEND_EXTRA_URLS | http://localhost:5173 |
| API | BACKEND_URL | https://realtime-chat-api-roxp.onrender.com |
| API | DATABASE_URL | 기존 Supabase PostgreSQL 연결 문자열 유지 |
| API | SECRET_KEY | 기존 무작위 키 유지. 없을 때만 Render 자동 생성. change-me와 예시 키는 교체 |
| API | GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET | Google 웹 애플리케이션 클라이언트 |
| API | KAKAO_CLIENT_ID / KAKAO_CLIENT_SECRET | 카카오 REST API 키와 해당 Client Secret |
| API | NAVER_CLIENT_ID / NAVER_CLIENT_SECRET | 네이버 로그인 애플리케이션 키 |
| API | SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY | Supabase 프로젝트 URL과 서버 전용 service_role 키 |
| API | SUPABASE_STORAGE_BUCKET | chat-uploads |
| API | GIPHY_API_KEY | GIF 검색용 선택 항목. 기존 공개 키 폐기 후 새 키 등록 |

세 공급자의 Redirect URI는 아래 표의 환경변수로 Blueprint에 포함됩니다. 운영에서는 DB, JWT 키, Storage, 세 공급자의 ID와 Secret이 모두 필요합니다. 누락되면 백엔드가 시작되지 않습니다. PORT와 RENDER는 플랫폼 제공 값입니다. API_V1_PREFIX는 기본 /api를 유지합니다. Redis 없이 단일 프로세스 메모리에서 WebSocket 연결을 관리합니다.

### 배포 후 대화와 GIF 확인

- 기존 GIF 선택창은 로그인한 상태에서 `GET /api/upload/gifs?q=welcome`을 호출합니다. 503이면 API 서비스의 Environment에 재발급한 `GIPHY_API_KEY`를 등록한 뒤 API를 재배포하세요. 로컬은 `backend/.env.local`에 설정합니다. 공개된 이전 키를 복원하거나 VITE 변수에 넣지 마세요. 401은 앱 로그인 상태, 429는 요청 한도, 502는 GIPHY 인증이나 연결 오류를 확인하세요.

### OAuth 개발자 콘솔

| 공급자 / 환경변수 | 등록할 URL |
| --- | --- |
| [Google 웹 클라이언트](https://developers.google.com/identity/protocols/oauth2/web-server) GOOGLE_REDIRECT_URI | https://realtime-chat-api-roxp.onrender.com/api/auth/google/redirect |
| [Kakao 로그인](https://developers.kakao.com/docs/latest/ko/kakaologin/rest-api) KAKAO_REDIRECT_URI | https://realtime-chat-api-roxp.onrender.com/api/auth/kakao/redirect |
| [Naver 웹 로그인](https://developers.naver.com/docs/login/devguide) NAVER_REDIRECT_URI | https://realtime-chat-api-roxp.onrender.com/api/auth/naver/redirect |

Google은 승인된 리디렉션 URI, 카카오는 로그인 활성화 후 REST API 키의 리다이렉트 URI, 네이버는 PC 웹 Callback URL에 입력합니다. 네이버 서비스 URL은 FRONTEND_URL입니다. 로컬 로그인이 필요하면 개발용 앱에도 backend/.env.example의 URL을 등록합니다.

1. 브라우저가 API의 GET /api/auth/{provider}에서 로그인 URL을 받아 같은 탭으로 이동합니다. 공급자 사이트는 Axios로 호출하지 않습니다.
2. 공급자가 /api/auth/{provider}/redirect로 code와 state를 돌려줍니다. 서버가 state를 검증하고 같은 URI로 코드를 교환한 뒤 프론트 /login으로 이동시킵니다. 별도 /callback은 JSON을 반환하며 같은 code를 두 번 교환할 수 없습니다.
3. 프론트가 URL fragment를 지우고 같은 탭의 state와 비교합니다. JWT로 /api/auth/me를 조회한 뒤 /chat으로 이동합니다. 다른 로그인 방식에 등록된 이메일은 원래 방식으로 로그인하세요.

### 배포 순서와 실패 진단

1. 기존 백엔드 Environment에서 필수 값의 존재 여부를 확인합니다. [Render Blueprint 문서](https://render.com/docs/blueprint-spec)에 따라 기존 Blueprint 업데이트는 sync: false 항목을 무시합니다. 새 비밀값은 해당 서비스에 직접 추가합니다. 기존 키가 노출됐다면 폐기하고 재발급하세요. JWT 키를 바꾸면 기존 로그인도 만료됩니다.
2. 저장 오류가 나면 같은 키의 중복, 키 이름의 공백, 서비스 편집 권한과 연결된 환경 그룹을 확인합니다. 브라우저 Network에서 실패한 저장 요청의 상태 코드, 오류 메시지와 요청 ID만 기록합니다. 원문 헤더, 요청 본문, HAR에는 비밀값이 있을 수 있습니다. 5xx가 지속되면 [Render 상태](https://status.render.com/)와 지원팀을 확인합니다.
3. Git 변경 목록에 .env나 업로드 파일이 없는지 확인하고 main에 push합니다. 기존 Blueprint의 변경 미리보기에서 두 서비스의 업데이트만 확인하고 동기화합니다. 새 Blueprint를 만들지 마세요.
4. API /health와 로그를 확인합니다. 웹은 Vite 빌드 시 주소가 들어가므로 환경변수 반영 뒤 다시 빌드합니다. /login 직접 접속이 404라면 기존 정적 사이트의 dist 배포 결과와 /* → /index.html rewrite를 확인합니다.
5. 브라우저 Network에서 요청 대상과 Origin, OPTIONS 응답을 확인합니다. 두 계정으로 일반 및 소셜 로그인, 방 생성, wss 연결(101), 메시지 전송과 재접속을 확인합니다. 이미지와 파일을 올리고 상대방이 다시 열 수 있는지 확인합니다. /health는 별도 DB 쿼리를 실행하지 않습니다.

[Supabase Storage 버킷](https://supabase.com/docs/guides/storage/buckets/fundamentals)은 현재 public URL을 반환합니다. chat-uploads는 URL을 가진 누구나 읽을 수 있는 공개 버킷이어야 이 방식이 동작합니다. 익명 쓰기 권한을 열 필요는 없습니다. 비공개 자료라면 버킷 공개 전환을 피하고 멤버 권한 검증과 서명 URL을 도입하세요. 기본 크기 제한은 5 MiB입니다. DB 백업 후 배포하고 기존 버킷과 DB 연결은 유지하세요.

## 로컬 검증

프로젝트 루트에서 PowerShell로 실행합니다. 테스트는 인메모리 SQLite와 모의 OAuth, Storage를 사용하며 실제 FastAPI lifespan을 실행합니다.

```powershell
Push-Location backend
.venv\Scripts\python.exe test_deployment.py
Pop-Location
Push-Location frontend
$env:VITE_BACKEND_URL = 'https://realtime-chat-api-roxp.onrender.com'
npm run build
Remove-Item Env:VITE_BACKEND_URL
Pop-Location
```

## 일반 로그인 계정

`users` 테이블에 아래 필드가 사용됩니다.

- `oauth_provider`: `google`, `kakao`, `naver`, `local`
- `oauth_id`: Google 계정은 Google subject, 일반 계정은 `local:{email}`
- `password_hash`: 일반 로그인 사용자 비밀번호 해시
- `is_active`: 활성 여부

구버전 DB에 `users.password_hash` 또는 `users.is_active`가 없다면 위의 DB 스키마 확인 및 변경 절차를 따릅니다.

비밀번호는 다음 제한을 가집니다.

- 8자 이상 32자 이하
- UTF-8 기준 72바이트 이하
- 서버와 프론트 모두 동일하게 검사

## 프론트 인증 흐름

- `/login`, `/signup`, `/chat` 경로를 사용합니다.
- 토큰만 보는 것이 아니라 `/api/auth/me`로 실제 로그인 상태를 확인합니다.
- 인증 실패 시 `/login`으로 리다이렉트합니다.
- 회원가입 성공 시 `/login`으로 이동합니다.
- 소셜 로그인 후에도 같은 방식으로 `/chat`에 진입합니다.
- 로그인 / 회원가입 화면에는 overlay 기반 안내 패널과 소셜 원형 아이콘 버튼 UI가 적용됩니다.
