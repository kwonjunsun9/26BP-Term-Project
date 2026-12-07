# 오늘뭐입지?

오늘 날씨에 맞는 옷차림을 추천하는 모바일 웹앱입니다. 지역을 선택하면 기온, 체감온도, 풍속, 강수 확률을 확인하고 추천 옷차림과 그 이유를 볼 수 있습니다. 옆 화면에서는 외출 전에 오늘의 주요 뉴스를 확인할 수 있습니다.

2026학년도 2학기 초급프로젝트 기말 과제로 진행합니다. 현재 날씨와 시간별·주간 예보는 기상청 데이터를 사용합니다.


## 주요 기능

### 현재 날씨 조회

[공공데이터포털 기상청 단기예보 조회서비스](https://www.data.go.kr/data/15084084/openapi.do)에서 활용 신청한 일반 인증키를 서버 환경변수 `KMA_SERVICE_KEY`로 설정합니다. 

### 오늘의 옷차림

- 첫 화면에서 지역을 선택하고 오늘의 날씨를 확인합니다.
- 체감온도로 기본 옷차림을 정합니다. 비가 예상되면 우산을, 바람이 강하면 방풍 겉옷이나 머리 손질 팁을 제안합니다.
- 추천 이유를 함께 보여줍니다. 예를 들어 기온이 영하 2도이고 풍속이 4m/s라면 ‘영하에 바람도 불어요. 패딩과 니트, 긴 바지를 추천해요. 밖에 오래 있다면 목도리도 챙겨요.’처럼 안내합니다.

### 오늘의 뉴스

- 모바일에서 옷차림 화면을 왼쪽으로 밀면 오른쪽에 있는 뉴스 화면이 열립니다. 모바일과 PC 모두 상단 탭으로 이동할 수 있습니다.
- 주요 뉴스 3건의 제목, 언론사, 보도 시각을 표시하고 원문 기사로 연결합니다.
- 뉴스 조회에 실패하면 뉴스 화면에서 다시 시도할 수 있습니다. 이때 날씨와 옷차림 추천은 계속 이용할 수 있습니다.

### 내 옷차림 기록

- 날씨, 추천 코디, 뉴스와 빈 달력은 로그인 없이 볼 수 있습니다. 즐겨찾기 탭에서도 추천 설정과 **코디 추가** 카드를 볼 수 있습니다. **코디 추가**나 달력 날짜에서 시작한 로그인은 로그인 창을 닫고 **오늘의 옷차림** 화면으로 돌아옵니다. 코디나 날짜를 다시 선택해 추가할 수 있습니다.
- 추천 코디를 편집하다 저장하려고 로그인하면 작성하던 편집창이 다시 열립니다. **저장**을 누르면 계정에 반영됩니다. 코디 카드의 체크 버튼에서 **예**를 선택하면 오늘의 옷차림으로 기록됩니다. 추천 카드에서 시작한 즐겨찾기나 기록은 계정이 연결된 뒤 이어집니다. 같은 날짜에 이미 기록이 있으면 기존 기록을 유지합니다.
- 로그아웃하면 계정의 코디와 기록이 화면에서 사라집니다. 추천 설정과 색상 팔레트는 기기에 남습니다. 앞선 버전에서 브라우저에 저장한 게스트 코디와 기록은 현재 버전에서 표시하거나 가져올 수 없습니다.
- 코디를 수정하거나 코디 또는 달력 기록을 삭제하면 상단 알림에서 3초 동안 **실행 취소**를 누를 수 있습니다. 새 알림이 떠도 앞선 작업의 실행 취소 시간은 따로 계산합니다. 삭제한 날짜에 새 기록이 있다면 새 기록을 유지합니다.

### Firebase Google 로그인

1. Firebase 콘솔의 **프로젝트 설정 → 내 앱**에서 웹 앱을 등록합니다. `.env.example`의 `VITE_FIREBASE_*` 네 항목에 `apiKey`, `authDomain`, `projectId`, `appId`를 각각 넣어 `.env.local`에 추가합니다.
2. **Authentication → Sign-in method → Google**에서 Google 제공자를 활성화하고 프로젝트 지원 이메일을 선택합니다. **Authentication → Settings → Authorized domains**에 `localhost`와 배포 시 사용할 JCloud 호스트를 추가합니다.
3. `npm ci`와 `npm run dev`를 실행한 뒤 상단 사람 아이콘에서 **Google 로그인**을 선택합니다. JCloud에서는 같은 `VITE_FIREBASE_*` 변수를 `npm run build` 실행 환경에 설정합니다.

### 채점 준비

테스트 계정 안내는 LMS에서 확인할 수 있습니다. 앱 상단의 사람 아이콘에서 **Google 로그인**을 선택합니다.

1. 로그아웃 상태에서 빈 달력이 표시되는지 확인하고, **코디 추가**와 달력 날짜를 눌러 로그인 안내가 바로 나오는지 확인합니다.
2. Google 로그인 후 **오늘의 옷차림** 화면이 보이는지 확인합니다. 로그인한 상태에서 코디나 날짜를 골라 저장한 뒤 기록 수정, 삭제, 실행 취소를 확인합니다.
3. 새로고침과 재로그인 후 기록이 남는지 확인하고, 다른 계정으로 로그인해 첫 계정의 기록이 보이지 않는지 확인합니다.

### Cloud Firestore

Firebase 프로젝트에 Cloud Firestore 기본 데이터베이스를 만든 뒤 아래 명령으로 저장소의 규칙을 적용합니다. 실제 프로젝트의 ID를 사용하세요.

```sh
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

| 경로 | 데이터 | 접근 권한 |
| --- | --- | --- |
| `users/{uid}/outfits/{outfitId}` | 이름, 스타일, 의상과 색상, 사진, 즐겨찾기 | 로그인 UID가 경로의 `uid`와 일치하는 사용자 |
| `users/{uid}/records/{YYYY-MM-DD}` | 날짜별 코디 스냅샷과 연결된 코디 ID | 로그인 UID가 경로의 `uid`와 일치하는 사용자 |

비로그인 요청과 다른 계정의 요청은 `firestore.rules`에서 거절됩니다. 연결된 코디와 날짜 기록을 함께 수정할 때는 하나의 트랜잭션으로 처리합니다. 다른 화면에서 같은 문서가 먼저 변경됐다면 최신 내용을 확인한 뒤 다시 저장해야 합니다.

코디와 기록을 생성하거나 수정할 때 Rules가 필드의 종류와 값의 범위를 검사합니다. 제목은 8자, 의상 이름은 20자, 색상은 32자, 사진 문자열은 700,000자까지 저장할 수 있습니다. 카탈로그에서 불러온 긴 의상 이름도 이 범위에서 저장됩니다. 날짜 기록의 문서 ID는 `YYYY-MM-DD` 형식으로 검사하며, 실제 달력 날짜 선택은 앱에서 처리합니다.

로그인은 되지만 계정 기록이 열리지 않으면 `.env.local`의 `VITE_FIREBASE_PROJECT_ID`에 해당하는 Firebase 프로젝트에서 **Firestore Database**의 데이터베이스 ID가 `(default)`인지, 위 명령으로 같은 프로젝트에 규칙을 적용했는지 확인합니다. 연결 지연 시 앱은 로그인한 계정의 읽기 요청으로 데이터베이스와 권한 상태를 진단합니다. 추천은 계속 표시되며 계정 기록과 저장 버튼은 실시간 구독이 확인된 뒤 열립니다.

### 테스트

```sh
npm ci
npm test
npm run build
npx --yes firebase-tools@15.38.1 emulators:exec --project demo-won --only auth,firestore "npm run test:emulator"
```

에뮬레이터 테스트 환경에는 Java 25를 사용합니다. 소유자와 제3자, 비로그인 상태에서 코디 및 기록 접근을 확인하고, 같은 계정의 다른 세션에서 변경 구독과 기록 복원을 검사합니다. GitHub Actions는 푸시와 PR에서 같은 빌드와 테스트를 실행합니다.

| 테스트 파일 | 패턴 및 검증 항목 |
| --- | --- |
| `tests/kma-weather-adapter.test.mjs` | Adapter · 기상청 응답의 숫자·시각 변환, 발표 시각 경계, 일 최저·최고기온, 하늘 상태와 계절별 체감온도 |
| `tests/request-cache.test.mjs` | Proxy · 만료 전 재사용, 만료 후 재요청, 동시 요청 병합, 실패 후 재시도, 용량 초과 시 삭제 순서 |
| `tests/weather-proxy.test.mjs` | Proxy · 같은 격자의 `MISS` → `HIT` 전환, 외부 호출 횟수 유지, 오류 응답 `400`·`503`·`502` |
| `tests/pending-outfit-action.test.mjs` | 로그인 전 작업의 임시 보관, 한 번만 복원, 만료와 형식 검사 |
| `tests/account-outfit-connection.test.mjs` | 계정 구독의 시간 초과, REST 진단, 데이터가 도착했을 때의 진단 취소 |
| `tests/outfit-device-settings.test.mjs` | 기존 기기 설정 유지, 코디와 기록을 제외한 설정 저장 |
| `tests/outfit-validation.test.mjs` | 편집기 입력 검사 · 카탈로그 저장과 경계값 허용, 잘못된 필드 형식 거절 |
| `tests/outfit-firestore.emulator.mjs` | Firestore Rules · 소유자만 접근, 쓰기 형식과 거절 후 기존 데이터 보존, Observer · 다른 세션의 변경 수신, Command · 삭제한 기록 복원 |

브라우저를 로컬 에뮬레이터에 연결할 때는 `.env.local`의 Firebase 프로젝트 ID를 `demo-won`으로 설정하고 나머지 Firebase 항목에도 테스트용 값을 넣은 뒤 `VITE_FIREBASE_USE_EMULATORS=true`를 추가합니다. 개발 서버는 Auth 9099번, Firestore 8189번을 사용합니다.

## 기술 스택과 배포

| 구분 | 사용 기술 |
| --- | --- |
| 화면 | React, TypeScript |
| 로그인·로그아웃 | Firebase Authentication |
| 기록 저장·권한 | Cloud Firestore, Firebase Security Rules |
| 빌드·테스트 자동화 | GitHub Actions |
| 프런트엔드 배포 | JCloud |

과제는 모바일 웹앱을 JCloud에 배포하는 범위로 진행합니다. Android·iOS용 Capacitor 빌드는 과제 이후로 계획합니다.

## 디자인 패턴 점검

| 패턴 | 코드 근거와 현재 상태 |
| --- | --- |
| Adapter | `server/kmaWeatherAdapter.mjs`의 `toCurrentWeather`가 기상청 관측·예보를 앱의 현재 날씨 형식으로 변환합니다. |
| Proxy | `server/weatherProxy.mjs`는 `server/requestCache.mjs`의 `createRequestCache`로 기상청 응답과 진행 중인 요청을 재사용합니다. |
| State | `src/outfit/OutfitWeather.tsx`에 로딩·성공·실패 상태 전환이 있습니다. GoF State의 근거로 제출하려면 상태별 동작과 위임 관계를 보강해야 합니다. |
| Strategy | 뉴스 제공자 구현 예정입니다. 뉴스 출처 선택에 따라 네이버 또는 구글 제공자의 검색 전략을 적용합니다. |
| Decorator | `src/outfit/recommendation.ts`에서 `withRainTip`, `withWindTip`, `withDustTip`을 기본 추천에 감싸 외출 팁을 추가합니다. |
| Facade | `src/outfit/recommendation.ts`의 `getOutfitRecommendation`이 사진 선택과 팁 적용을 화면에 하나의 호출로 제공합니다. 지역별 날씨 조회는 별도 흐름입니다. |
| Observer | `src/outfit/outfitFirestore.ts`의 `observeAccountOutfits`가 두 컬렉션의 스냅샷을 구독해 코디 목록과 기록 화면이 공유하는 상태를 갱신합니다. |
| Command | `src/outfit/outfitRecordCommand.ts`의 `deleteRecordCommand`가 삭제 전 기록과 실행·복원 동작을 함께 보관합니다. `OutfitPanel`이 각 삭제 명령을 해당 알림의 실행 취소 버튼에 연결합니다. |

과제 보고서에는 패턴별 해결 문제, 선택 이유, 참여 코드와 구조도, 적용 전후 차이, 검증 결과를 기록합니다. 위 표에서 보강이 필요한 항목을 확인한 뒤 8종의 근거를 확정합니다.

## 개발 순서

1. React 프로젝트를 준비하고 모바일·PC 화면의 메뉴 이동을 구현합니다.
2. 지역 선택과 날씨 API 조회를 연결합니다.
3. 옷차림 추천 규칙을 구현하고 핵심 조건을 테스트합니다.
4. Firebase 인증과 Firestore 접근 권한을 설정합니다.
5. 개인 기록의 등록·조회·수정·삭제와 삭제 취소를 구현합니다.
6. 뉴스 화면과 모바일 스와이프를 연결합니다.
7. GitHub Actions에서 빌드와 테스트를 실행하고 JCloud에 배포합니다. 새로고침 후 기록 유지와 로그아웃·다른 계정에서의 접근 제한을 확인합니다.
8. 보고서 PDF, 1~3분 시연 영상, 제출용 커밋 SHA와 JCloud 접속 정보를 정리합니다.

