# 3회차 버그 점검 · 지연 응답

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
