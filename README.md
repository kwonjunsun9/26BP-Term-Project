# WOW

**W**eather · **O**utfit · **neW**s : 오늘의 날씨를 확인하고, 오늘의 날씨에 맞는 옷차림을 고르고, 오늘의 뉴스를 한곳에서 보는 웹앱입니다.

2026학년도 2학기 초급프로젝트 기말 과제입니다.

- 배포 주소: http://s.jedutools.io:44081
- 테스트 계정: LMS 제출물에서 확인할 수 있습니다.

## 화면 구성

| 화면 | 내용 |
| --- | --- |
| Weather | 현재 위치 또는 선택한 지역의 현재 날씨, 체감온도·바람·습도·자외선·미세먼지, 시간별·주간 예보 |
| Outfit | 날씨에 맞는 추천 코디, 내 코디(즐겨찾기), 날짜별 옷차림 기록 달력 |
| News | 실시간 인기 검색어, 검색어별 관련 뉴스와 검색 관심도, 최근 HOT 이슈, 분야별·언론사별 뉴스 |

PC에서는 상단 메뉴로, 휴대폰에서는 상단 ☰ 메뉴로 화면을 이동합니다.

## 주요 기능

### Weather

- 처음 열면 현재 위치의 날씨를 보여 줍니다. 위치를 확인하지 못하면 상단 알림을 띄우고 선택한 지역의 날씨를 보여 줍니다.
  - 브라우저는 HTTPS 또는 localhost에서만 위치를 알려 줍니다. 배포 주소는 HTTP라서 현재 위치를 받지 못하고, 처음부터 선택한 지역(기본: 서울)의 날씨를 보여 줍니다.
- 현재 날씨와 시간별·주간 예보는 기상청 단기예보, 자외선 지수는 기상청 생활기상지수, 미세먼지는 에어코리아 데이터를 사용합니다.
- 시간별 예보는 좌우 버튼이나 드래그로 넘겨 볼 수 있습니다.

### Outfit

- 체감온도와 비·바람·미세먼지에 맞춰 추천 코디와 외출 팁을 보여 줍니다.
- 로그인하면 추천 코디를 고쳐 내 코디로 저장하고, 즐겨찾기와 날짜별 옷차림 기록을 남길 수 있습니다.
- 코디 사진을 올리면 카드에 보일 정사각형 부분을 끌어서 옮기고 확대해 고를 수 있습니다.
- 코디를 수정하거나 기록을 삭제하면 상단 알림에서 3초 동안 **실행 취소**를 누를 수 있습니다.
- 로그인하지 않아도 날씨, 추천 코디, 뉴스, 빈 달력을 볼 수 있습니다. 저장이 필요한 버튼을 누르면 로그인 안내가 나옵니다.

### News

- Google 트렌드의 한국 실시간 인기 검색어를 보여 줍니다. 수집이 늦어지면 마지막 목록이나 추천 검색어를 대신 보여 줍니다.
- 검색어를 고르면 네이버 뉴스와 Google 뉴스의 관련 기사, 네이버 데이터랩의 최근 1주일 검색 관심도를 보여 줍니다.
- 여러 언론사가 함께 보도한 기사를 묶어 '최근 HOT 이슈'로 보여 주고, '분야별·언론사별 뉴스'도 볼 수 있습니다. 언론사 순서는 바꾸거나 숨길 수 있습니다.

### 계정

- Google 계정으로 로그인합니다. 로그인·로그아웃 후에는 화면을 새로 불러옵니다.
- 계정 메뉴의 **회원탈퇴**를 누르면 Google 계정을 다시 확인한 뒤 내 코디와 기록, 로그인 계정을 삭제합니다.
- 코디와 기록은 Cloud Firestore에 저장되며, 본인만 읽고 쓸 수 있습니다.

## 기술 스택

| 구분 | 사용 기술 |
| --- | --- |
| 화면 | React 19, TypeScript, Vite |
| 서버 | Node.js (날씨·뉴스 API 중계와 캐시) |
| 로그인 | Firebase Authentication (Google) |
| 데이터 저장·권한 | Cloud Firestore, Firestore Security Rules |
| 자동 검사 | GitHub Actions |
| 배포 | JCloud |

## 실행 방법

### 1. 환경변수

`.env.example`을 복사해 `.env.local`을 만들고 값을 채웁니다. 실제 키는 저장소에 올리지 않습니다.

| 변수 | 용도 |
| --- | --- |
| `KMA_SERVICE_KEY` | 공공데이터포털 인증키 (기상청 단기예보·생활기상지수, 에어코리아) |
| `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` | 네이버 뉴스 검색, 데이터랩 검색 관심도 |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase 웹 앱 설정 |
| `NEWS_TRENDS_SNAPSHOT` | 마지막 인기 검색어를 저장할 파일 경로. 서버를 다시 켜도 목록을 유지합니다. |
| `PORT` | 운영 서버 포트 |

Google 뉴스 RSS와 Google 트렌드는 인증키가 필요 없습니다.

### 2. 개발 서버

```sh
npm ci
npm run dev
```

### 3. 운영 배포 (JCloud)

```sh
cd ~/26BP-Term-Project && git pull && npm ci && npm run build && pm2 restart wow
```

`npm run build`를 실행하는 환경에 `VITE_FIREBASE_*` 변수가 있어야 로그인이 동작합니다. Firebase 콘솔의 **Authentication → Settings → Authorized domains**에 배포 주소를 추가합니다.

### 4. Firestore 규칙 적용

```sh
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

| 경로 | 데이터 | 접근 권한 |
| --- | --- | --- |
| `users/{uid}/outfits/{outfitId}` | 코디 이름, 스타일, 의상과 색상, 사진, 즐겨찾기 | 로그인한 본인만 |
| `users/{uid}/records/{YYYY-MM-DD}` | 날짜별 코디 기록 | 로그인한 본인만 |

규칙은 저장되는 값의 종류와 길이도 검사합니다(코디 이름 8자, 의상 이름 20자, 사진 700,000자 등).

## 테스트

```sh
npm test
npm run build
npx --yes firebase-tools@15.38.1 emulators:exec --project demo-won --only auth,firestore "npm run test:emulator"
```

에뮬레이터 테스트에는 Java 25가 필요합니다. GitHub Actions도 푸시와 PR마다 같은 검사를 실행합니다.

| 테스트 파일 | 확인하는 내용 |
| --- | --- |
| `kma-weather-adapter` | 기상청 응답을 앱의 날씨 형식으로 바꾸기, 체감온도 |
| `request-cache`, `weather-proxy` | 응답 재사용, 동시 요청 합치기, 실패 후 재시도, 오류 응답 |
| `trends-api` | 인기 검색어 변환과 대체 목록 |
| `news-providers` | 네이버·Google 뉴스 변환, 출처별 실패 처리, 검색 관심도 |
| `news-publishers`, `news-publisher-names` | 언론사 피드, HOT 이슈 묶기, 언론사 이름 |
| `outfit-recommendation`, `outfit-piece-options` | 기온별 추천과 비·바람·미세먼지 팁, 의상 선택지 |
| `outfit-validation`, `outfit-device-settings` | 코디 입력 검사, 기기 설정 저장 |
| `photo-crop` | 사진 자르기 영역 계산(위치 이동, 확대, 사진 밖으로 나가지 않기) |
| `outfit-edit-command`, `outfit-record-command` | 수정·삭제의 실행 취소 |
| `account-connection-state`, `account-outfit-connection` | 계정 연결 상태 전환과 진단 |
| `outfit-firestore.emulator` | Firestore 규칙(본인만 접근), 다른 화면의 변경 반영, 삭제 복원 |

## 디자인 패턴

| 패턴 | 적용 위치 |
| --- | --- |
| Adapter | `server/kmaWeatherAdapter.mjs` — 기상청 응답을 앱의 날씨 형식으로 변환 |
| Proxy | `server/weatherProxy.mjs`, `server/requestCache.mjs` — 외부 API 응답과 진행 중 요청을 재사용 |
| State | `src/outfit/accountConnectionState.ts` — 계정 연결 상태(연결 중·지연·준비됨·실패)별 전환 |
| Strategy | `server/news/providers.mjs` — 네이버·Google 뉴스 제공자가 같은 `search` 방식을 사용 |
| Composite | `server/news/providers.mjs`의 `createCompositeProvider` — 두 제공자를 한 번에 호출하고 결과를 출처별로 반환 |
| Decorator | `src/outfit/recommendation.ts`의 `withRainTip`·`withWindTip`·`withDustTip` — 기본 추천에 외출 팁을 덧붙임 |
| Facade | `src/outfit/recommendation.ts`의 `getOutfitRecommendation` — 사진 선택과 팁 적용을 한 번의 호출로 제공 |
| Observer | `src/outfit/outfitFirestore.ts`의 `observeAccountOutfits` — Firestore 변경을 구독해 화면에 반영 |
| Command | `src/outfit/outfitRecordCommand.ts`의 `deleteRecordCommand` — 삭제와 되돌리기를 함께 보관해 실행 취소에 사용 |

## 사용한 데이터

- 기상청 단기예보·생활기상지수, 에어코리아 대기오염정보 (공공데이터포털)
- 네이버 검색 API(뉴스), 네이버 데이터랩
- Google 뉴스 RSS, Google 트렌드
- 각 언론사 RSS
- 행정구역 경계 데이터 (`src/assets/administrative-districts.LICENSE.md` 참고)

© 권준성 (kwonjunsun9)
