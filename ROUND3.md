# 3회차 실험 기록

## 1단계 버그 점검 · 지연 응답

2026-12-29 KST 확인 시점에 evidence/round2.json의 각 end 이후 커밋 49개를 집계했다.
작업 요청 수나 최초 구현의 결함 수와 같다고 볼 수 없다. 아래 해시는 집계 종료점이다.

| 저장소 | 커밋 수 | 종료점 |
|---|---:|---|
| 01-SyncTwin | 4 | e0f5d14 |
| 02-TalkNest | 6 | 9a1ed04 |
| 03-TeamForge | 5 | 583e580 |
| 04-MiniCommerce | 7 | e40b285 |
| 05-PixelDesk | 3 | 413db99 |
| 06-VoidRush | 6 | 0808171 |
| 07-QuickIndex | 3 | 7c1b996 |
| 08-ArcLite | 5 | 4ef719b |
| 09-TaskPilot | 3 | b606d20 |
| 10-PulseBoard | 7 | 357918e |

## 동일한 테스트를 세 시점에 적용한 결과

각 저장소의 deepseek-baseline, 2회차 end, 아래 수정본을 별도 임시 폴더에 git archive로 풀었다.
각 폴더에서 수정본의 테스트 파일을 사용했다. 표는 통과 개수다.

| 저장소와 수정본 | 최초 | 2회차 | 수정본 | 관찰 |
|---|---:|---:|---:|---|
| TalkNest 9a1ed04 | 2/8 | 2/8 | 8/8 | webui/static/app-data.js에서 방 전환 뒤 저장 완료와 404가 이전 선택을 바꿈. 같은 방을 다시 열어도 전환 번호를 검사해야 함 |
| PixelDesk 04e056e | 0/1 | 0/1 | 1/1 | src/editor/store.ts에서 문서 교체 뒤 권한 응답이 예전 저장 파일을 다시 연결함 |
| PulseBoard a41c525 | 0/2 | 0/2 | 2/2 | src/lib/state/authoringActions.ts에서 이전 프로필의 템플릿 생성·삭제 결과가 현재 목록을 바꿈 |

재현 명령은 각 프로젝트 루트에서 순서대로 다음과 같다. Vitest는 기존 로컬 의존성을 사용했다.

- TalkNest · `node --test tests/unit/room-navigation.test.mjs`
- PixelDesk · `node node_modules/vitest/vitest.mjs run tests/unit/projectTarget.test.ts -t "does not reattach"`
- PulseBoard · `node node_modules/@sveltejs/kit/svelte-kit.js sync` 후 `node node_modules/vitest/vitest.mjs run tests/component/template-session.test.ts --config vitest.component.config.ts`

## 반영 범위

규칙 0.15.0에서 stale의 선택 어휘와 지침을 확장했다. 방·프로필 전환, 파일 복원, 편집 응답 등에서 지연이나 순서 문제가 함께 언급되면 적용한다.
성공과 오류를 처리할 때 대상·소유자와 요청 세대를 다시 대조하고, 같은 대상을 다시 열었을 때도 새 입력이 보존되는지 검증한다.
요청당 최대 두 규칙, 256자 제한을 유지한다. 기존 JS 작업 갱신 검사는 화면 전환을 자동 판정하지 않는다.

[격리된 DSH에서 관측한 90개 세션](eval/pilot/observed-r3.json)은 기존 과제의 지침 전달을 검증했다.
새 화면 전환 표현의 선택은 tests/rules.test.mjs에서 별도로 검사한다. 실제 모델 호출이나 생성 코드 개선율 측정은 하지 않았다.


## 3단계 장애 복원력 · 로컬 데이터 이전과 묶음 저장

2단계에서는 위 종료점 이후 새 커밋이 없었다. 3단계에서는 저장소를 옮기거나 한 묶음을 가져오는 도중 쓰기가 실패한 두 사례를 선별했다.
기존 persist 지침은 성공 표시·잔액 등 화면 변경을 함께 요청해야 선택되므로 두 과제에 적용되지 않았다.

| 프로젝트 | 파일과 수정본 | 실패 조건 | 최초 구현과 1단계 종료본 | 수정본 |
|---|---|---|---|---|
| TalkNest | webui/static/storage.js · 3e6a010 | 보낼 메시지를 localStorage에서 IndexedDB로 옮길 때 트랜잭션 중단 | 원본 큐가 비고 재시도 뒤 메시지가 사라짐 | 원본 유지 후 재시도 성공, 기존 항목과 병합 |
| PixelDesk | src/editor/extensions/presetStorage.ts · 7f46a0c | 저장 한도 200개 중 199개가 찬 상태에서 2개 가져오기 | 한도 오류 후에도 첫 항목이 남음 | 가져오기 거부 후 저장 내용 불변 |

각 수정본의 테스트 파일을 deepseek-baseline, 1단계 종료본, 수정본의 독립된 임시 복사본에서 실행했다.
두 테스트 모두 앞 두 시점에서 단언이 실패하고 수정본에서 통과했다.

- TalkNest · `node --test tests/browser/outbox-recovery.test.mjs` (Chrome)
- PixelDesk · `node node_modules/vitest/vitest.mjs run tests/unit/presets.test.ts -t "rejects a bundle that exceeds"` (jsdom 로컬 저장소)

규칙 0.16.0은 로컬 저장소와 데이터 이전·묶음 가져오기 표현이 같은 문맥에 있으면 persistTransferText를 선택한다.
예를 들어 “IndexedDB로 메시지 마이그레이션”에는 원본 보존과 중단·재시도 검증을 안내한다.
“로컬 저장소에서 구매 후 잔액 변경”에는 기존 persistText를 사용한다.
두 지침은 같은 persist 설정과 우선순위를 공유하며 요청 하나에 한 번만 들어간다.
기존 저장 진단의 범위는 그대로다. 실제 앱 데이터의 마이그레이션을 실행하거나 검증하는 기능은 추가하지 않았다.

### 3단계 집계와 검증

1단계 종료점 이후 10개 프로젝트에서 29개 커밋을 확인했다. 아래는 확인 시점의 집계이며 각 결함이 최초 구현에 존재했는지는 위 두 사례에서만 확인했다.

| 프로젝트 | 추가 커밋 | 확인 시점 |
|---|---:|---|
| 01-SyncTwin | 4 | 7644171 |
| 02-TalkNest | 4 | 2a4f2ca |
| 03-TeamForge | 3 | 5c798f5 |
| 04-MiniCommerce | 2 | 682f000 |
| 05-PixelDesk | 2 | 14d70e9 |
| 06-VoidRush | 3 | 0cd4b5a |
| 07-QuickIndex | 3 | 461e390 |
| 08-ArcLite | 3 | 4b5f6f4 |
| 09-TaskPilot | 2 | 1a60ad1 |
| 10-PulseBoard | 3 | a76164b |

DSH 0.4.0-rc.1에서 규칙 0.16.0으로 기존 90개 세션을 오프라인 재실행했다. 지침 ID와 본문 해시가 90/90 일치했고, 대조 과제 15개에 오탐은 없었다. 이번에 추가한 표현은 tests/rules.test.mjs에서 6개 언어로 확인하고 tests/dsh.test.mjs에서 다음 요청의 기존 지침 복귀를 확인했다. 실제 모델 호출은 없었다.

## 4단계 테스트 사각지대 · 후속 쓰기 실패와 재시도

10개 스레드에서 두 번씩 수행한 점검 20건의 결과를 3단계 종료점과 대조했다. 추가된 31개 커밋은 모두 테스트 파일만 변경했다.
실패 상황을 어떻게 검증할지 보여 주는 사례로 사용했다. 커밋 수를 최초 구현의 결함 수로 해석할 수 없다.

| 프로젝트 | 추가 커밋 | 확인 시점 |
|---|---:|---|
| 01-SyncTwin | 4 | 55e143a |
| 02-TalkNest | 4 | 3cd888e |
| 03-TeamForge | 4 | b929ec3 |
| 04-MiniCommerce | 3 | 22f7f59 |
| 05-PixelDesk | 2 | ef5d4e7 |
| 06-VoidRush | 3 | 2ab9073 |
| 07-QuickIndex | 2 | ded2e45 |
| 08-ArcLite | 4 | ec3c668 |
| 09-TaskPilot | 2 | 4c7ca63 |
| 10-PulseBoard | 3 | 2fd01bb |

### 지침에 반영한 공통 검증 방법

- TalkNest 2979ed2 · internal/store/v06_test.go에서 두 번째 웹훅 저장에 실패를 주입했다. 메시지, 이벤트, 전달 목록과 커서를 확인한 뒤 같은 요청을 다시 보냈다.
- TeamForge 544f31a · tests/api.test.ts에서 소유권 이전 알림을 실패시켰다. 기존 역할, 활동 수와 수신자 목록을 비교하고 제약을 제거한 후 재시도했다.
- PulseBoard 5a6c591 · tests/backend/v13-authoring.test.ts에서 오래된 체크포인트 정리를 실패시켰다. 대시보드와 이력 전체를 비교하고 같은 기준 버전으로 다시 저장했다.

TalkNest와 PulseBoard는 각 커밋의 임시 복사본에서 아래 테스트를 직접 재실행해 통과를 확인했다. TeamForge는 테스트 코드와 스레드의 실행 결과를 대조했다.

- TalkNest · `go test ./internal/store -run ^TestWebhookPartialEnqueueRollbackAndRetry$ -count=1 -v`
- PulseBoard · `node node_modules/@sveltejs/kit/svelte-kit.js sync` 후 `node node_modules/vitest/vitest.mjs run tests/backend/v13-authoring.test.ts -t "rolls back edits"`

규칙 0.17.0은 “DB 롤백 테스트를 추가해”처럼 DB와 롤백 검증을 같은 문맥에서 요청할 때 atomicTestText를 사용한다.
기존 atomic 설정을 따르며 일반 쓰기 지침과 중복 삽입하지 않는다. 분산 트랜잭션, 미리보기, 문서 전용 요청은 제외한다.
새 분기는 6개 언어 선택 테스트와 호스트의 연속 요청 테스트로 검증했다. DSH 0.4.0-rc.1 기존 오프라인 과제는 90/90 일치, 대조 과제 오탐 0/15였다. 실제 모델 호출은 없었다.

### 별도 후속 항목

VoidRush 스레드는 src/game/engine.ts의 2.2초 돌진 대기시간이 132틱 뒤에도 양수로 남는다고 보고했고, 테스트 전용 범위에 따라 실패한 신규 테스트를 원복했다.
동일 산식을 60Hz로 반복하면 약 3×10⁻¹⁵초가 남는다. 이 사례는 미수정 상태이며 단일 프로젝트에서만 확인되어 공통 규칙에 포함하지 않았다.

## 5단계 성능 · 반복 조회

10개 스레드의 점검 20건에서 4단계 종료점 이후 커밋 23개를 확인했다. 이 중 두 프로젝트에서 같은 입력을 세 시점에 재실행했다.

| 프로젝트 | 추가 커밋 | 확인 시점 |
|---|---:|---|
| 01-SyncTwin | 2 | 66ed4a7 |
| 02-TalkNest | 3 | 4a0ec54 |
| 03-TeamForge | 3 | b227cf9 |
| 04-MiniCommerce | 3 | ee52331 |
| 05-PixelDesk | 2 | 336b9e1 |
| 06-VoidRush | 2 | 101135f |
| 07-QuickIndex | 2 | 607cd25 |
| 08-ArcLite | 2 | 8a79728 |
| 09-TaskPilot | 2 | bb16d22 |
| 10-PulseBoard | 2 | 6290e3e |

### 반복 조회 재현

| 프로젝트와 측정값 | deepseek-baseline | 4단계 종료 | 해당 수정본 |
|---|---:|---:|---:|
| TalkNest · 검색 결과별 relationshipQ 호출 | 20 | 20 | 0 |
| TalkNest · 검색 시간 중앙값 | 3.49 ms | 3.11 ms | 0.93 ms |
| PixelDesk · 이미지 읽기 / 읽기 트랜잭션 | 6 / 6 | 6 / 6 | 2 / 1 |

- TalkNest 0437a8c · internal/store/users.go의 SearchUsers가 관계 조회를 검색 SQL에 통합한다. 각 시점의 임시 복사본에 수정본의 internal/store/discovery_test.go를 적용해 사용자 1,000명 중 20명을 검색했다. `go test ./internal/store -run ^TestSearchUsersBatch$ -bench ^BenchmarkSearchUsers$ -benchtime=30x -count=3`으로 정렬과 관계를 확인하고 3회 중앙값을 구했다. 별도로 relationshipQ 진입을 계수해 검색마다 0회인지 검사했다. 0회는 개별 관계 조회가 없어졌다는 뜻이며 검색 자체는 실행된다.
- PixelDesk c72505e · src/editor/persistence/autosave.ts에서 이미지 해시를 중복 제거하고 읽기 트랜잭션을 공유한다. 각 임시 복사본에서 수정본의 tests/e2e/recovery.spec.ts를 사용해 Vite 빌드 후 Chrome에서 `autosave cleanup avoids redundant` 검사를 실행했다. 레이어 6개가 해시 2개를 공유하는 문서의 이름을 변경했다. 최초·4단계에서 읽기 횟수 단언이 실패하고 수정본에서 통과했다.

### 규칙 0.18.0

batch는 SQL 또는 IndexedDB 등 저장소 문맥과 항목별 반복 조회 신호가 함께 있을 때 고유 키 조회, 원래 순서·중복·누락 처리 유지, 읽기 횟수 측정을 안내한다. 자동으로 SQL을 실행하지 않는다. 기존 우선순위와 지침 2개·256자 제한을 유지했다. 규칙 목록을 명시한 기존 설정은 그대로 유지하므로 필요하면 설정에서 batch를 켠다.

기존 90개 세션 실험은 원래 5개 규칙의 정적 비교 조건을 유지하고 동적 선택에는 전체 규칙을 적용한다. 새 규칙의 효과는 기존 실험 수치로 추정할 수 없다.

DSH 0.4.0-rc.1 격리 프로필에서 기존 90개 세션이 모두 일치했다. 별도 12개 요청의 한국어 지침 본문도 대조했다. evidence/rule-cases.json의 batch 적용 예시 8개는 batch만, 문서 전용 2개와 단일 조회 1개는 빈 본문, “IndexedDB에 일괄 저장”은 persistTransferText만 확인했다. 실제 모델 호출은 없었다.

## 6단계 유지보수 · 미리보기와 실행의 판정 일치

10개 스레드에서 각 2회씩 완료한 작업을 5단계 종료점과 비교했다. 22개 커밋의 범위는 Git 이력 기준이다. VoidRush의 62658cb는 제목에 R2로 표시됐지만 5단계 종료점 이후 이번 스레드에서 수행한 작업이라 포함했다.

| 프로젝트 | 추가 커밋 | 확인 시점 |
|---|---:|---|
| 01-SyncTwin | 3 | 74bc183 |
| 02-TalkNest | 3 | d25612a |
| 03-TeamForge | 2 | 867cac2 |
| 04-MiniCommerce | 2 | 36690d1 |
| 05-PixelDesk | 2 | 2fb56b0 |
| 06-VoidRush | 2 | 526f349 |
| 07-QuickIndex | 2 | c1601bc |
| 08-ArcLite | 2 | 98d5c59 |
| 09-TaskPilot | 2 | 41b5bf4 |
| 10-PulseBoard | 2 | aa05d20 |

### 구조 비교

- MiniCommerce · 최초 구현과 ee52331에서 app/services/orders/quote.py와 checkout.py가 각각 재고 부족을 판정했다. 36690d1에서 두 경로가 checkout_source.py의 check_checkout_line을 호출한다. 견적의 오류 목록과 주문 확정의 오류 처리는 각 호출부에 남는다.
- ArcLite · 최초 구현과 8a79728에서 src/detail/dry_run.cpp와 pack_session.cpp가 기존 아카이브 블록 크기를 각각 검사했다. 최초 구현의 오류 분류 차이는 5단계 종료 시점에 이미 해소됐다. 0f04ee6에서 두 경로가 validate_add_target을 호출한다.

각 시점의 Git 파일에서 해당 조건의 정의 수가 2 → 2 → 1로 바뀌고 두 호출부가 공통 함수를 사용하는지 확인했다. evidence/round3-replay.json의 parity 항목은 이 구조 검사의 결과다. 서로 다른 두 제품에서 같은 런타임 오류가 재현됐다는 의미는 아니다.

### 규칙 0.19.0

미리보기·견적과 실행·주문 확정이 같은 문맥에 있고 검증, 가격, 재고 등 판정 대상도 있을 때 parity 지침을 제안한다. 서로 다른 정책을 명시한 경우와 미리보기만 요청한 경우는 제외한다. 기존 6개 규칙 뒤에 배치해 지침 수와 길이 한도를 유지한다. 설정에 규칙 목록을 저장한 경우에는 parity를 직접 켜야 한다.

Blindspot 내부에서도 src/select.mjs의 taskVariants를 선택기와 tools/catalog.mjs가 공유한다. 저장소 이전과 롤백 테스트의 부모 조건, 대체 신호 및 번역 키가 일치하는지 빌드할 때 검사한다.

DSH 0.4.0-rc.1 격리 프로필에서 기존 90개 세션의 지침이 모두 일치했다. 별도 검사에서 6개 언어 입력 8건은 한국어 parity 지침을, 문서 전용·별도 정책·단일 경로·실행 제외 4건은 빈 본문을 확인했다. 모델 호출이나 실제 생성 코드 품질 비교는 수행하지 않았다.
