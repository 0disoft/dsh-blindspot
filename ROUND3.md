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
