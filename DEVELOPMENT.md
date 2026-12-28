# 개발 및 평가 안내

[3회차 지연 응답·로컬 저장 장애·롤백 테스트 분석](ROUND3.md) · 규칙 0.17.0

## v1.21.0 검수 및 패키징

### 1.21.0 출시 전 검수 기록

- 빌드·타입체크·전체 테스트 309개·Chromium 320px 6개 언어·패키지 58개 파일 검증 통과. 설정 저장 성공과 실패, 확장 검사 전환, 잘못된 응답과 재시도는 브라우저에서 모의 서비스를 사용했다.
- 격리된 DSH 0.4.0-alpha.2에서 설치·재시작·중복·이전 버전·업그레이드·롤백·복원·지침·삭제·비호환 처리 10개를 확인했다. 실제 Connection 경로에서 별칭 사용 위치와 세션 분리를 확인했다. 사용자 데스크톱 프로필을 수정하거나 실제 모델을 호출하지 않았다.
- [1.20.0 대비 교차 측정](bench/release-v1.21.json)에서 패널과 results는 각각 3개 파일을 한 번씩 읽었다. 200회 p95는 패널 4.21 → 4.58ms, results 4.14 → 4.13ms였다. 49개 코드 블록 처리 p95는 첫 실행 +15.0%, 두 번째 −15.3%로 변동했다. 6개 경로에서 10% 초과 악화가 반복된 항목은 없었다.
- 검수 시점 npm latest는 1.11.2다. 1.21.0 공개 게시, 인증 상태, 실제 첫 제출 통과율과 비용 절감은 검증되지 않았다. 모의 검증 결과로 자동 절감 기준을 낮추지 않는다.

### 세션과 예비 실험의 비용 비교

- [90슬롯 평가](eval/pilot/README.md)는 첫 제출의 완전 통과만 센다. 별도 승인된 후속 실험이 없어 재요청은 미관측이다. 회귀·빌드·사용량·독립 확인 여부를 구분한다.
- 세션의 cost start부터 finish까지는 후속 요청까지 한 작업이다. comparison은 동일 입력의 fixed와 trial만 비교한다. 유효 쌍 3개 이상, 성공 감소와 개별 성공 손실 없음, 검증 성공당 총 토큰 15% 이상 절감이 모두 필요하다. 자동 적용 중 비용 초과·실패·회귀 시 fixed로 돌아간다. Command Code는 관측만 허용한다. 측정 중 규칙 제외 상태가 바뀌거나 실패한 시도의 공급자가 달라지면 해당 비교를 무효화한다.
- 단위는 tokens-per-verified-success다. 입력·출력·캐시를 합산하며 생략한 UTF-8 바이트를 더하거나 빼지 않는다. 비용 관측을 시작한 승인 세션에서만 패널과 status, results에 비교 정보를 표시한다.

### 늦은 응답 검사

- staleChecks 기본값은 false다. 확장 검사와 stale 규칙을 함께 켜야 관련 후보에 적용한다. 검사 결과는 패널과 results의 선택 필드 stale에만 구조화하며 status에서도 요약한다. 제외되거나 대상이 없으면 필드를 생략한다.
- src/stale.mjs는 65,536 UTF-16 코드 단위 이내의 단일 동기 JS 함수에서 첫 인자를 작업, 둘째를 응답으로 가정한다. 실패 시 violations와 합성 example을 반환한다. 작업을 그대로 반환하거나 작업을 펼쳐 open을 false로 바꾸고 응답 pages를 복사하는 경로만 모델링한다. 정상 입력도 수용하지 못하면 보류한다.
- tests/stale.test.mjs의 합성 가드 8종 모두 판정 가능했다. tests/pilot.test.mjs의 기존 print 예제 2개 중 2개를 구분했고 meters 통계는 제외했다. 독립 실사용 표본의 지원율과 오탐률은 미측정이다. passed는 이 모형의 8가지 조합에만 해당한다.

### 문자 경계 검사

- 직접 선언한 const 별칭과 같은 범위의 후속 생성자 호출을 추적한다. 선언 대신 호출 위치를 기록하며 불확실한 별칭에는 기존 indirect 사유를 유지한다. 승인된 파일의 검사 캐시 키는 segmenter@3이다.
- [평가 기록](eval/polyfill.md)은 기존 합성 표본, 최초 외부 검토 표본, 별도의 최종 확인 표본을 구분한다. 원문을 수정하지 말고 새 평가 집합은 별도 파일에 추가한다.
- 1.19.0 소스에서 `npm run bench:diagnostics -- dist/dsh-blindspot-1.18.0.tgz`로 [6개 경로의 성능](bench/diagnostics-v1.19.json)을 비교한다. 별칭 128개 입력은 진단 변화가 의도된 유일한 경로다. 구버전의 선언 위치와 신버전의 생성자 위치, 경고 사유, 상세 건수와 초과 건수를 각각 검증한다.

### 진단 조회

- 패널과 status·results는 한 번의 동기 조회 동안만 승인 객체와 예상 해시 배열이 같은 검증 결과를 재사용한다. 파일 본문은 보관하지 않는다. 새 요청과 패치 확인은 항상 독립적으로 수행한다.
- 5초 초과와 일반 RPC 실패는 별도 메시지를 표시한다. 재시도는 현재 세션의 로컬 진단만 다시 조회한다. 정상 무소견, 세션 전환과 취소에는 경고를 표시하지 않는다.
- `npm run bench:panel -- <직전 버전의 tgz 경로>`는 로컬 승인 묶음에서 두 진단이 함께 존재할 때의 파일 읽기 횟수와 p95를 비교한다. 기본 경로는 dist다. [측정 원자료](bench/panel-v1.18.json)는 경로별 10회 준비 후 각 버전 200회 교차 측정한 값이다. 응답 시간에는 로컬 RPC 처리 또는 명령 JSON 변환이 포함된다. 실제 네트워크와 모델 응답 시간은 포함되지 않는다.

### 배포와 복구

- 공개 버전은 `npm view dsh-blindspot@latest version`으로 확인한다. 로컬 복구용 1.20.0 파일과 npm의 이전 안정 버전은 다를 수 있다. 작업 요약의 이전 버전은 배포 직전 npm에 등록된 더 낮은 버전 중 tarball이 있고 폐기되지 않은 최신 정식 버전이다.
- `.github/workflows/publish.yml`에서 패키지와 태그를 검사한다. `tools/publish.mjs`가 검증본 SHA-512와 npm 메타데이터를 대조한다. 같은 버전과 해시가 있으면 게시를 생략한다. 해당 버전의 배포 파일 URL이나 무결성 값이 없으면 확인을 중단한다. latest가 다른 경우 태그를 강제로 옮기지 않는다.
- npm 조회 장애나 인증 오류가 발생하면 원인 해결 후 해당 태그의 실패 작업만 다시 실행한다. 게시 직후 조회가 실패해도 재실행은 사전 조회부터 시작한다. 바이트 불일치는 중단하고 원본 산출물과 버전을 조사한다. OIDC 실패 시 별도 토큰을 사용하지 않는다. 기존 1.16.0 태그는 당시 워크플로를 사용한다.

### 진단 계약

- `src/reviews.mjs`의 diagnosticRules는 자동 진단 입력만 정의한다. missing·atomic은 지침만 제공한다. stale은 관련 후보이면서 확장 검사와 늦은 응답 검사를 모두 켠 경우 답변과 승인된 JS 쓰기·편집을 검사한다. 같은 턴에서 대상이 없는 후속 메시지는 직전 결과를 지우지 않는다. 새 요청 또는 모델 빌드 변경 시 이전 판정을 폐기한다. text는 관련 후보에 남은 경우 답변과 승인된 쓰기를 검사하며 edit에는 확장 설정이 필요하다. persist는 후보 여부와 무관하게 확장 검사가 켜진 승인 묶음에서만 동작한다. 요청 종료·세션 제외·도구 성공·해시 일치 조건은 별도로 확인한다.
- 규칙 추가 시 Config 기본값, 클라이언트 카탈로그, 진단 표를 맞춘다. 지침 전용은 빈 입력 표로 명시한다. 공개 규칙 스키마와 두 지침·256 코드 포인트 제한을 유지한다.
- `npm run bench:diagnostics`는 현재 매니페스트의 rollback 버전을 기준으로 비교한다. 1.17 측정 재현에는 1.17 소스와 1.16.0 기준본을 사용한다. [1.17 측정 기록](bench/diagnostics-v1.17.json)의 baselineHash와 일치해야 한다.

### 로컬 검증

Node.js 22.18 이상에서 `npm ci` 후 `npm run build`, `npm run typecheck`, `npm test`, `npm run test:ui`, `npm run release` 순서로 확인한다. UI 테스트에는 Chromium이 필요하다. [세션 패널 검증](tests/host/panel.md)과 [공급자별 측정](eval/pilot/README.md)을 참조한다.

- DSH는 설치 환경의 @deepseek-ai/schemastery를 프로필에 제공한다. 프로필에 중복 설치하지 않도록 패키지 관리자에서는 선택 피어로 선언한다. 런타임에서는 필수이며 DSH 외부에서 직접 모듈을 가져오는 경우 호환되는 버전을 별도 설치해야 한다. 개발 의존성 3.18.5와 DSH 0.4.0-alpha.1에 포함된 3.20.2-alpha.3을 검증했다.
- 규칙 승인과 순서는 rules/core.json, 설정용 번역은 client/messages.json에서 관리한다. client/index.js의 자동 생성 구간은 직접 수정하지 않는다.
- 요청별 진단은 src/reviews.mjs에서 관리한다. `polyfillReport.state`의 not-run과 no-target은 성공을 보증하지 않는다. 위치는 1부터 시작하며 블록을 나누기 전 입력 한도에 걸리면 block은 0이다. 행과 열을 결정할 수 없으면 null이다.
- 확장 진단을 끄면 단일 편집·세 파일 persist 진단만 중단된다. 승인된 파일 검증과 기존 패치 미리보기는 유지된다. persist는 정해진 세 모듈의 참조 모형에만 적용한다.
- Command Code는 관측 전용이다. 실제 호스트 버전, 서버 빌드, 추론 강도, 사용량 중 하나라도 확인되지 않으면 자동 비용 최적화를 선택하지 않는다. 실모델 비교에는 별도 예산 승인이 필요하다.

## 성공 작업당 비용과 실행 정책

별도 측정을 시작하지 않은 승인 세션에서는 기존 설정이 유지된다. 승인 후 /blindspot cost start로 다음 요청부터 작업을 측정하고 같은 구현을 위한 재요청과 교정을 모두 포함한다. 마지막 응답과 검증이 끝난 다음 /blindspot cost finish로 닫는다. /blindspot cost는 현재 작업, 동일 조건의 이력과 비교 결과를 표시한다. /blindspot cost fixed로 항상 고정 정책을 선택할 수 있다. 새 승인이나 off는 측정과 이력을 버린다.

### 짝비교와 전환

- 같은 승인 세션에서 cost fixed → 작업 → cost finish 순서로 기준을 만든다. 격리한 반복 실험에서 같은 시작 파일과 첫 요청을 사용해 cost trial → 작업 → cost finish로 비교한다. trial은 사용자가 명시한 비교 실행이다. 짝이 없으면 고정 정책으로 실행한다. 플러그인이 파일을 초기화하거나 모델에 실험을 요청하지 않는다.
- src/cost.mjs는 첫 요청과 승인 파일의 시작 해시, 언어 설정, 대상 모델·빌드, 추론 설정, 버전과 검증 설정을 묶는다. 동일 조건만 비교한다. 4.1 Flash 1214는 설정한 deepseek-flash 별칭의 대상이다. 호스트가 별칭만 보고하면 실제 서버 빌드를 별도로 증명할 수 없다. 별칭이나 보고된 빌드가 다르면 최적화를 중지한다.
- 최소 3쌍에서 총토큰을 검증 성공 작업 수로 나눈 값이 기준 대비 15% 이상 낮고, 중대 회귀가 없고, 완료율과 기존 성공 작업이 유지되어야 다음 cost start가 lean을 선택한다. 이는 동작 기준이며 통계적 유의성을 보장하지 않는다. 제한 정책은 검증된 지침만 축약하고 승인된 후보를 최대 1개로 제한하며 같은 작업의 후속 요청에서 이미 승인된 성공 캐시를 재사용한다. 명시적 off, 의무 검사, 시간·파일 제한과 수정기 중지는 그대로 적용한다.
- 누락이나 설정 변경은 현재 작업을 고정 정책으로 전환하고 해당 비교 근거를 무효화한다. 자동 선택 후 미완료, 회귀 또는 비용 기준 미달이 생겨도 다시 고정 정책부터 시작한다. 저널 재검증은 당시 후보 상한을 보존한다. 전체 롤백은 off 후 v1.8.0을 재설치하고 재시작한다.

### 집계 범위

DSH session/event의 assistant/message 및 assistant/attempt에서 같은 세션·턴의 사용량만 합산한다. seq가 동일한 중복 알림은 한 번만 센다. 입력, 캐시 읽기·쓰기, 출력 토큰을 더하며 출력에 포함된 추론 토큰은 다시 더하지 않는다. 사용량이 불완전하면 null이다. 완료된 마지막 턴과 해당 작업의 최신 통과 판정이 모두 필요하다. 패치 제안 자체는 성공이 아니다. 실패와 중단에서 소비한 토큰도 분자에 포함한다. 검증 시도, 후보 수, 재사용 횟수, 생략 바이트, 감시 결과는 costTask로 연결한다. 승인 세션 메모리에 최근 64건만 보관하며 원문이나 모델 응답을 저장하지 않는다.

tests/cost.test.mjs는 합성 수치로 경계값, 완료율, 중단·재시도, 재사용과 복귀를 검증한다. tests/host/probe.cjs는 임시 DSH 세션에 합성 사용량 이벤트를 추가해 집계를 확인한다. 90개 파일럿 관측은 지침 조립 검증이다. 실제 모델 사용량이나 완료율 비교 자료가 없으므로 실제 15% 절감 달성 여부는 미측정이다.

## v1.8.0 프로젝트별 수정기 중지와 재승인

Blindspot은 파일을 직접 쓰지 않는다. 이 버전의 중지 지점은 검증된 후보의 자동 선택 및 패치 출력이다. src/guard.mjs가 승인한 작업 폴더와 수정기 버전별로 관리한다. 중지된 후보도 검증 결과는 남기되 순위에서 제외하고 번호 지정 패치로도 제공하지 않는다. 대안이 없으면 guard-blocked로 보류한다. 다른 수정기와 지침은 유지한다.

- 제안 후 파일 전체가 특정 후보의 해시와 일치할 때만 검사한다. 묶음은 세 파일과 역할이 전부 일치해야 한다. 같은 바이트가 확인됐다는 뜻이며 누가 반영했는지는 증명하지 않는다. 호스트 이벤트, status, results, patch, guard 및 journal resume에서 확인할 수 있다. 무조건적인 파일 감시는 하지 않는다.
- 내장된 구현과 입력으로 원본과 교정본을 각각 두 번 실행한다. 같은 케이스에서 원본은 통과하고 교정 후에만 안정적으로 발생한 중대 실패를 근거로 삼는다. src/flow.mjs의 duplicateRetry는 이미 처리한 ID는 조회할 수 있으나 새 쓰기 트랜잭션이 거부되는 고정 입력으로 중복 요청을 검사한다. 실제 프로젝트의 DB나 소스는 실행하지 않는다. 이 계약에서 중복 요청은 추가 상태 변경이나 알림 없이 false를 반환해야 한다.
- /blindspot guard와 /blindspot results의 guard에 blocked, last, verifyOnly가 표시된다. 반영 미확인, 불충분한 근거, 불안정한 결과는 중지 근거로 사용하지 않는다. 감시 자체가 실패하면 해당 승인 세션에서는 검증만 수행한다. 정상 검사 결과와 별도 감시 결과를 구분한다.
- 기본 중지는 플러그인 인스턴스의 메모리에 남는다. --journal을 승인하면 기존 해시와 함께 변환 ID 및 내장 구현 번호를 저장하고, 중지 시 별도 .stop 기록에 해당 범위와 실패 ID를 남긴다. 재시작하면 승인 시 기존 중지 기록을 확인한다. journal resolve는 중지를 해제하지 않는다. 변환 근거가 없는 예전 저널은 자동 중지에 사용하지 않는다.
- 같은 파일과 교정 결과를 승인한 repair 세션에서 /blindspot guard recheck <수정기 ID>를 실행한다. 저장된 중지를 해제할 때는 --journal도 필요하다. 같은 회귀 검사가 통과한 뒤 60초 안에 /blindspot approve <코드>로 다시 승인한다. 승인 시점에도 범위와 현재 해시, 검사 결과를 다시 확인한다. 파일이 바뀌었거나 회귀가 남아 있으면 중지를 유지한다.
- tests/guard.test.mjs에서 두 번째 트랜잭션 후보 적용, 같은 프로젝트 내 대안 선택, 다른 프로젝트 분리, 저널 재개, 손상 시 검증 전용 전환과 재승인을 확인한다. v1.7.0에는 중지 기능이 없다. 복귀가 필요하면 off 후 이전 패키지를 설치하고 verify 모드만 사용한다.

## v1.7.0 중단 후 검증 재개

기본은 기록하지 않는다. 신뢰하는 로컬 DSH 프로필에서 /blindspot on repair label.js --journal 또는 /blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare --journal을 요청하고 경로와 기록 안내를 확인한 뒤 60초 안에 승인한다. verify도 사용할 수 있다. --journal은 마지막 옵션이다. 이 승인 범위에서 이후에 관찰한 쓰기만 기록한다. /blindspot journal off는 새 기록과 조회를 중단하고 이전 기록을 보존한다. /blindspot off는 세션 권한도 해제한다.

- src/journal.mjs는 DSH_HOME(기본 ~/.dsh) 아래 blindspot-journal에 프로필과 승인 범위 해시별로 JSON을 저장한다. 각 항목은 임의 ID, 스키마, 단계, 범위·정책 해시, 순서대로 나열한 변경 전·목표 파일 해시만 담는다. 없는 파일은 absent로 표시한다. 승인 코드, 경로 문자열, 원문, 실행 토큰, 패치 본문을 기록하지 않는다. 해시도 민감할 수 있으므로 신뢰하는 로컬 저장소에서만 사용한다.
- src/attempts.mjs는 실제 호스트 쓰기 직전에 write 기록을 만든다. 검증을 통과한 패치를 제안하면 같은 ID를 patch 기록으로 갱신한다. 임시 파일을 동기화하고 같은 디렉터리에서 이름을 바꾼다. 중단 시 남은 임시 파일은 복구에 사용하지 않는다. 프로세스 종료를 시험했으며 전원 장애에 대한 디스크 내구성은 보증하지 않는다.
- 재시작하면 항상 OFF다. 같은 프로필, 워크스페이스, 파일 순서, 모드와 정책으로 재승인한 다음 /blindspot journal list로 ID와 현재 상태를 본다. /blindspot journal resume <id>는 활성 작업과 범위가 겹치면 거절한다. write는 DSH 쓰기, patch는 제안된 교정을 기준으로 비교한다. applied는 현재 바이트가 목표와 같다는 뜻으로 작성자나 DB 커밋까지 증명하지 않는다.
- unapplied이면 현재 내용을 전량 재검사한다. patch인 경우에만 현재 정책으로 후보를 다시 생성하고 검증한 결과 해시까지 일치해야 /blindspot patch로 볼 수 있다. applied는 현재 결과만 새로 검사하고 패치를 중복 제안하지 않는다. mixed와 external은 보류한다. 미지원·누락 파일은 성공으로 승격하지 않는다. 어떤 경우에도 사용자의 도구 호출을 재실행하거나 삭제된 내용을 복원하지 않는다.
- /blindspot journal resolve <id>는 직접 확인한 기록 한 건만 삭제한다. 손상 또는 호환되지 않는 항목은 남긴다. 범위당 64개까지 보관하며 한도 또는 기록 오류 시 신규 검증을 보류한다. DSH 자체 쓰기는 차단하지 않는다. 이전 버전으로 돌아가려면 off 후 v1.6.0을 재설치하고 재시작한다. 이전 버전은 이 저널을 사용하지 않는다.

tests/journal.test.mjs는 별도 프로세스에서 단일 쓰기와 패치, 세 파일 각각의 쓰기와 패치, 두 저널 교체 시점의 직전·직후를 합해 20회 강제 종료한다. tests/host/probe.cjs는 임시 DSH를 재시작하고 재승인 전 접근 차단, 미반영 패치 재검증, 개별 기록 정리를 확인한다.

## v1.6.0 병렬 작업과 늦은 결과 처리

src/attempts.mjs는 같은 DSH 플러그인 인스턴스에서 진행 중인 검증을 추적한다. 새 승인마다 한도 1로 시작한다. 독립된 에이전트가 각각 /blindspot parallel 2 또는 /blindspot parallel 4를 설정하면 활성 세션과 신규 세션의 최저 한도까지 서로 다른 파일 집합의 검증을 동시에 진행한다. /blindspot status 및 /blindspot results의 parallel 값으로 설정을 확인한다.

- 한 세션은 동시에 하나의 검증만 진행한다. 단일 파일과 세 파일 묶음은 모두 승인된 전체 경로 집합을 비교한다. 한도 초과 시 새 판정은 parallel-limit으로 보류한다. 한 파일이라도 겹치면 기존 검증을 취소하고 새 판정도 concurrent로 보류한다. 자동 재시도나 쓰기 대기열은 없다. DSH의 실제 파일 변경은 계속 진행되며 이후 승인된 새 실행에서 다시 검사해야 한다.
- tools/execute에서 승인 소유자, 사용자 작업, 시도 번호, 정책 해시, 입력 세대를 묶는다. tools/result는 같은 세션·토큰·시도에서 한 번만 처리한다. 단일 파일과 묶음 검사기가 예상 변경 후 해시를 별도로 확인한다. 기록의 execution.generation은 해당 실행 직전의 해시다. 여러 번에 걸쳐 만든 묶음에서 before는 묶음 작업의 최초 세대라 서로 다를 수 있다.
- 사용자 요청 교체, 새 승인, 취소, 시간 초과, 정책 전환, off 및 dispose는 진행 중인 판정의 권한을 회수한다. 복구 시 참여 세션마다 /blindspot parallel 1로 되돌리거나 /blindspot off로 종료한다. 패키지 복구는 v1.5.0을 재설치하고 재시작한다.
- 파일을 잠그거나 별도 프로세스의 쓰기를 제어하지 않는다. 파일 해시로 확인할 수 없는 동일 내용 재작성과 관찰 사이에 변경 후 복원된 내용까지 구별하지는 못한다. 동시성은 도구 실행과 검증 구간의 중첩을 뜻한다. CPU 검사를 별도 스레드에 배분하지 않는다.

tests/attempts.test.mjs는 4개 에이전트의 32회 반복에서 완료 순서와 취소·외부 편집·중복 통지를 교차시킨다. tests/verify.test.mjs에는 다음 사용자 요청에 이전 패치가 노출된 문제의 회귀 테스트가 있다. tests/host/probe.cjs는 임시 DSH 프로필에서 서로 다른 승인 두 개의 실제 write를 함께 시작하고 결과의 소유자가 다른지 확인한다.

## v1.5.0 UI·저장·상태 묶음 검증

/blindspot on verify --bundle ui.mjs store.mjs state.mjs 또는 /blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare 로 세 파일의 경로와 순서를 확인하고 별도로 승인한다. 하나의 로컬 디렉터리에 서로 다른 .js 또는 .mjs 파일 세 개만 허용한다. 기존 단일 파일 권한은 확장되지 않는다. 기존 파일을 승인하는 것만으로는 검사를 시작하지 않는다. 승인 후 DSH의 write 또는 단일 일치 edit가 필요하다.

- src/flow.mjs에는 동기식 submit, save, apply의 고정 함수가 있다. 해당 템플릿과 정확히 일치하는 모듈만 식별한다. UI의 import가 승인한 두 파일을 가리켜야 한다. LF와 CRLF 및 마지막 줄바꿈 유무를 허용한다. 실제 프로젝트 코드와 DB를 실행하지 않고 내장 함수와 메모리 저장소로 성공, 마지막 영수증 쓰기 실패, 재시도, 중복 요청, 기존 UI 항목과의 일치를 두 번 확인한다. 다른 구현이나 비동기 처리, 실제 DB의 내구성은 검증 대상 밖이다.
- src/bundle.mjs는 승인 순서와 워크스페이스, 세 파일의 해시로 한 세대를 식별한다. 세 파일이 모두 없던 시점에서 순서대로 생성하거나 전체 통과 상태에서 새 실패가 발생할 때만 교정한다. 파일이 부족하면 partial로 남기고 기존 실패와 불명확한 입력은 교정하지 않는다. 세 파일 중 하나라도 예상과 다르면 후보를 폐기한다. 세션 중 재사용과 지침 축약은 끄고 귀속은 유지한다.
- repair는 변경해야 하는 모듈만 교체한다. 기본 후보는 잠금과 영수증을 한 트랜잭션에 묶고 커밋 후 상태와 알림을 반영한다. --compare는 중복 여부 확인까지 트랜잭션 내부로 옮긴 후보도 검사한다. 같은 후보는 한 번만 시험한다. 전체를 통과한 후보의 삽입·삭제 비용을 파일별로 합산해 비교한다. results의 members에는 승인 순서대로 세 해시가 들어간다.
- /blindspot patch는 변경하지 않은 파일까지 다시 확인한 후 변경된 파일의 diff를 한 묶음으로 제공한다. 파일 시스템의 원자적 스냅샷이나 조건부 일괄 쓰기는 보장하지 않는다. 패치 출력 후 파일이 바뀌면 다시 검사한다. /blindspot off 또는 새 승인으로 후보와 권한을 폐기한다. 플러그인이 원본을 쓰지 않으므로 사용자 변경도 되돌리지 않는다. 버전 복구는 off 후 v1.4.0 패키지 재설치와 재시작으로 진행한다.

tests/bundle.test.mjs는 12가지 모듈 조합을 대조한다. 격리한 임시 저장소에서 두 패치를 각각 적용하고 결과 전체가 신뢰하는 템플릿과 일치하는지 확인한 다음 eval/field/checks.mjs의 locker SQLite 트리거로 마지막 쓰기 실패와 재시도를 검증한다. tests/host/probe.cjs는 실제 DSH에서 세 번의 write, 미완료 상태, 묶음 제안, 원본 보존을 확인한다.

## v1.4.0 검증된 교정안 중 최소 변경 선택

기본 /blindspot on repair label.js는 기존 펼침 문법 후보 하나만 허용한다. 두 후보를 비교하려면 /blindspot on repair label.js --compare 요청에 표시된 두 변환과 파일을 확인하고 60초 안에 별도 승인한다. 승인 전에는 기존 정책이 유지된다. verify에서는 비교 옵션을 거부한다. attribution off에서는 기존 단일 후보 방식으로 복귀한다.

- src/verify.mjs의 text/code-points@3은 승인 파일의 truncateLabel 단독 모듈에서 문자열과 음이 아닌 정수 한도를 가정한다. 비교 정책은 slice의 쉼표 뒤 공백과 탭을 0~32개까지 허용한다. 새 회귀 또는 생성이 확인된 파일의 실패만 후보 대상이다. 미확인, 기존 실패, 미지원 형태는 제안하지 않는다.
- src/candidates.mjs는 동일한 불변 문자열에서 독립적으로 두 표현식을 만든다. 1번 text/array-slice@1은 펼침 문법과 표준 간격을 쓰고 2번 text/array-from@1은 Array.from으로 변환하고 기존 slice 간격을 유지한다. 16 KiB 한도를 넘는 후보는 제외한다. 비교 시 매번 고정된 여섯 입력을 두 번 검사하며 검사 결과 캐시를 사용하지 않는다. 플러그인은 프로젝트 코드를 실행하거나 원본을 쓰지 않는다.
- 통과한 후보에 한해 바뀐 ASCII 표현식의 삽입·삭제 바이트 합을 최소화한다. 바이트 교체는 삭제와 삽입으로 계산한다. /blindspot results의 trials에는 후보 해시, 변환, 결과와 changeBytes를 기록한다. selection은 minimum, only-pass, tie, none 중 하나다. 동률이면 기본 후보를 비워 두고 /blindspot patch 1 또는 /blindspot patch 2로 각각 확인한다. 출력 시 원본과 후보 해시를 다시 확인한다.
- tests/verify.test.mjs에서 쉼표 뒤 공백 1개, 8개, 9개의 변경 비용은 각각 14 대 21, 21 대 21, 22 대 21바이트다. 여섯 패치를 임시 파일에 각각 적용하고 해시와 함수 동작을 확인한다. 이 값은 모델 호출 수, 재시도 감소나 토큰 절감량을 뜻하지 않는다.
- 복귀하려면 --compare 없이 repair 또는 verify를 재승인한다. 패키지 전체를 되돌리려면 /blindspot off 후 v1.3.0을 재설치하고 DSH를 재시작한다.

## v1.3.0 검증된 지침의 반복 비용

src/hints.mjs는 승인 세션마다 독립적으로 지침 조립을 집계한다. 사용자 요청에 truncateLabel이 명시되고 기존 선택기가 text를 선택한 경우에만 축약할 수 있다. 최초 조립과 preview는 최대 두 지침, 256자 이내의 기존 안내를 유지한다. 지침 선택과 필수 검사는 그대로 실행한다.

- 기본 /blindspot trim observe는 실제 문구를 유지한다. /blindspot trim on은 같은 사용자 작업의 후속 조립에서 유니코드 자르기 안내만 생략한다. 강조 위치, 고유 접미사 및 다른 규칙은 유지한다. /blindspot trim off로 즉시 복구한다.
- 승인한 파일의 DSH 쓰기나 편집이 통과하고 귀속이 created, clean, resolved 중 하나여야 한다. reuse와 attribution이 켜져 있어야 하며 후보 제안만으로는 생략할 수 없다. 매번 최신 검사 ID와 파일 해시를 확인한다. 유효 시간은 통과 이후 60초다. 새 작업, idle, 정책 변경, 작업 중인 쓰기, 만료 시 이전 증거를 사용하지 않는다.
- 새 회귀, 재사용 불일치, 다른 파일을 다루는 도구 호출 또는 범위가 불명확한 도구가 관찰되면 해당 작업이 끝날 때까지 전체 안내로 복귀한다. 승인 범위 밖의 파일 시스템을 감시하지 않는다. 전체 버전 복구는 /blindspot off 후 v1.2.0 패키지를 재설치하고 재시작한다.
- /blindspot results의 trim에서 eligible과 possibleBytes는 축약 가능한 조립 횟수와 UTF-8 바이트 차이의 누계다. omitted와 omittedBytes는 실제로 축약한 조립만 센다. off에서는 집계하지 않는다. 승인 교체 시 초기화된다. tokens는 null이다.

6개 언어의 혼합 지침 테스트에서 축약 1회당 영어 24, 한국어 92, 중국어 간체 60, 힌디어 87, 스페인어 24, 프랑스어 30바이트가 줄었다. tests/host/probe.cjs는 격리된 DSH에서 실제 write 후 관찰, 축약, 외부 수정 시 복귀를 확인한다. 조립 횟수는 실제 모델 호출 수와 다를 수 있다. 모델 생성 성공률과 과금 입력 토큰은 미측정이다.

## v1.2.0 검증 결과 재사용

승인할 때마다 src/verify.mjs의 verificationPlan이 빈 캐시를 만든다. 승인 범위, 검사기 버전, 정책과 고정 입력 해시, Node 및 V8 버전은 이 계획의 수명 동안 고정된다. 두 허용 표현식은 프로젝트 모듈을 불러오지 않으므로 의존 파일과 잠금 파일 목록이 모두 비어 있다. src/reuse.mjs는 이 두 목록이 명시적으로 비어 있고 시간이나 외부 상태에 의존하지 않는다고 선언된 검사만 허용한다. 의존 파일을 사용하는 검사를 추가할 때는 모든 관련 입력의 동일성을 검증하기 전까지 재사용 대상에서 제외한다.

- 매번 파일을 열어 경로, 크기, 파일 식별자, 내용 해시를 다시 확인한다. 세션 안에서 내용 해시로 최대 16건의 통과 결과를 찾는다. 원문, 모델 응답, 실패, 취소, 타임아웃, 미확인 결과와 교정 후보는 저장하지 않는다. 교정 후보는 항상 새로 검사한다.
- /blindspot results의 verification.before 및 after는 full(실행), compared(대조), reused(재사용), absent(변경 전 파일 없음), mismatch(불일치)를 구분한다. 비교에 이르지 못한 작업에는 verification이 없다. 첫 캐시 적중과 이후 32회 간격으로 전량 검사한다. 불일치하면 그 작업의 판정을 보류하고 캐시를 비운 후 새 승인까지 전량 검사한다.
- /blindspot reuse off 또는 on으로 전환하면 진행 중인 검증과 기존 후보를 폐기하고 캐시를 비운다. attribution off에서는 재사용이 중지된다. 전체 롤백은 /blindspot off 후 v1.1.0 패키지를 재설치하고 DSH를 재시작한다.

### 로컬 성능 측정

npm run bench:reuse로 재현한다. Node v26.15.1에서 3회 측정했다. 매회 4,096건을 전량 검사와 대조해 1,980건을 재사용했고 불일치와 잘못된 통과는 모두 0건이었다. 고정된 성공 입력 4개를 순환하는 반복 측정으로 신규 파일의 속도를 예측할 수 없다.

| 측정 범위 | 회당 각 조건 표본 | p95 단축률 3회 | 중앙값 |
| --- | ---: | --- | ---: |
| 해시가 준비된 검사 함수 | 25,600 | 95.65%, 95.83%, 95.65% | 95.65% |
| 변경 전후 파일을 읽고 결과를 기록하는 begin과 end | 1,280 | 6.41%, 0.25%, 0.46% | 0.46% |

세션 경로는 20% 단축 목표에 미달했다. 두 측정 모두 호스트 쓰기 시간과 모델 응답 시간을 제외한다. 비용이나 토큰 절감은 측정하지 않았다.

## v1.1.0 기존 실패 귀속

승인한 파일의 변경 전후 해시가 DSH 작업과 일치해야 비교한다. src/verify.mjs는 각 시점의 문자열을 독립적으로 해석하고 같은 여섯 입력으로 두 번씩 검사한다. 프로젝트 코드는 실행하지 않는다. src/attribution.mjs의 observe와 attribute는 플러그인과 과거 사례 재현에서 함께 쓴다. 동일한 실패란 같은 입력에서 관찰한 오답이 같다는 뜻이며 근본 원인이 같다는 증명은 아니다.

기존 결과 스키마 1에 attribution과 비교 가능한 경우의 evidence를 추가했다. /blindspot results의 evidence.before와 evidence.after에는 검사 버전, 정책과 고정 입력의 해시, 결과, 실패한 입력 번호와 오답 해시가 들어간다. 원문은 저장하지 않는다. 이전 기록에 귀속 정보가 없으면 unknown으로 읽는다.

| attribution | 조건 | repair 모드에서의 처리 |
| --- | --- | --- |
| regression | 통과 후 실패 | 후보 1개 재검사 |
| preexisting | 양쪽에서 같은 실패 | 보류 |
| changed-failure, unstable, incompatible | 실패 내용 변경, 반복 결과 불일치, 검사 조건 불일치 | 보류 |
| unknown | 비교 증거 부족 또는 지원하지 않는 작업 | 제안 없음 |
| created | 파일 부재 확인 후 생성 | 실패 시에만 후보 재검사 |
| clean, resolved | 계속 통과 또는 실패 후 통과 | 제안 없음 |
| disabled | 단일 검사 모드 | v1.0 방식으로 기존 실패와 미확인 실패 제외 |

/blindspot attribution off는 현재 승인 세션을 단일 검사로 바꾼다. on으로 복귀할 수 있다. 변경 시 진행 중인 비교를 취소하고 마지막 패치를 폐기한다. 이전 결과는 세션에 남으며 새 승인은 비교 모드로 시작한다. 전체 버전을 복원하려면 /blindspot off 후 dsh-blindspot-1.0.0.tgz를 같은 프로필에 재설치하고 재시작한다.

### 과거 사례 검증

아래 명령은 신뢰하는 실험 저장소의 커밋을 임시 폴더에 풀어 테스트를 실행한다. 로컬 PixelDesk 의존성 및 QuickIndex의 오프라인 Cargo 캐시가 필요하다. 플러그인 설치 파일에는 포함되지 않는다.

~~~powershell
node replay/attribution.mjs C:\dev\dsh-blindspot-experiments png
node replay/attribution.mjs C:\dev\dsh-blindspot-experiments reset
~~~

- PixelDesk에서 tests/e2e/io-persistence.spec.ts의 손상 PNG 입력과 안내 문구를 사용한다. replay/png.ts.in은 jsdom에서 이미지 디코딩 실패만 모의하고 deserializeProject의 예외 문구를 검사한다. 브라우저 화면 전체를 검증하지 않는다. 9945868e700d 통과 → d0161ec13ce4 회귀 → fbbd12cbbe7d 기존 실패 → 45af86ca0d64 해결.
- QuickIndex에서 replay/reset.rs.in으로 인덱스 커밋 직후의 중단을 재현한다. d6fcf43861bc와 03d20ab05170 모두 문서 0개, 파일 기록 3개로 실패한다. 96ad717be2b8에서 문서와 파일 기록이 모두 0으로 복구됐다. 각 스냅샷에서 두 번씩 결과가 일치했다.

## v1.0.0 로컬 검증 후보

정식 배포와 모델 효과 판정은 보류한다. 프로젝트 파일을 덮어쓰는 권한은 제공하지 않는다. 릴리스 명령은 로컬 설치용 tgz만 생성한다.

### 이전과 복귀

- v0.12.1의 `on`은 오류와 이전 안내만 반환한다. v1은 항상 OFF로 시작한다. 신뢰하는 로컬 DSH 폴더에서 `/blindspot on verify src/label.js` 또는 `/blindspot on repair src/label.js`로 확인 요청을 만든다. 기본 대상은 label.js다. 경로·모드·검사를 확인하고 표시된 일회용 `/blindspot approve <코드>`를 60초 안에 직접 입력해야 한다. 승인 전에는 이전 활성 세션의 권한이 유지된다. 새 승인 시 이전 결과와 후보가 폐기된다. 세션별 코드 확인은 다른 DSH 플러그인에 대한 보안 경계가 아니다.
- `/blindspot hint exclude text`, `hint include text`, `hint reset`은 표시만 제어한다. 2개·256자 상한과 관계없이 승인된 JS 검사기가 실행된다. 기존 exclude·include·reset은 오류와 안내만 반환한다. preview와 CLI는 여전히 문구 선택 진단용이다.
- `/blindspot off`로 승인과 제안을 폐기한 후 v0.12.1 패키지를 재설치하고 DSH를 재시작한다. 이전 프로필에 권한을 이관하지 않는다. 이미 사람이 적용한 패치는 자동으로 복원되지 않는다. 예전 실험 배치는 당시 체크아웃에서 실행한다.

### 관찰 경계와 결과 계약

- src/host/dsh.mjs는 workingDirectory.get/host로 로컬 작업 폴더와 세션을 대조한다. src/verify.mjs의 scopeFor는 파일 하나만 허용한다. 상대 경로 구성 요소는 영문·숫자·하이픈·밑줄·점으로 제한하며 상위 경로, 절대 경로, 링크, 장치 별칭을 거부한다. 부모 폴더가 존재해야 한다. 사용자가 신뢰하는 폴더에서만 사용한다.
- tools/execute에서 승인된 실제 DSH write 또는 단일 일치 edit 직전의 해시와 예상 결과 해시를 계산한다. next를 한 번 호출하고 도구 결과는 바꾸지 않는다. tools/result에서 동일한 실행 토큰·성공·절대 경로·실제 해시가 확인돼야 판정한다. 파일은 UTF-8, 최대 16 KiB다. 관찰 시간은 실행당 250 ms로 제한하고 지연·누락·취소·경합을 통과로 세지 않는다. 동기 파일 시스템 호출을 강제 중단하는 제한은 아니다. 셸·다른 도구·외부 편집을 전부 관찰할 수 없다. 승인 범위는 Blindspot에만 적용된다.
- 검사 범위는 export function truncateLabel(value, limit) 하나만 포함하는 모듈이다. 문자열과 음이 아닌 정수 코드 포인트 한도라는 명시적 계약에서 value.slice(0, limit)와 [...value].slice(0, limit).join('') 두 형태만 해석한다. 허용 문법과 대응하는 내장 연산으로 기본 동작과 보조 평면 문자 등 여섯 입력을 검사한다. 임의 코드·저장소 테스트·모델을 실행하지 않는다. 그래핌 단위 자르기, 일반 목적 JS 및 코드베이스 전체의 정확성을 판정하지 않는다.
- `/blindspot results`는 policy와 최근 32개 records를 JSON으로 반환한다. 스키마 1은 id·scope·mode·checker·before·after·candidate·attempts·modelCalls·ms·status·reason을 기록하며 후보 생성 시 transform을 추가한다. before가 absent이면 신규 파일, null은 정보 없음이다. 경로는 상태 안내와 패치에만 표시한다. 원문·로그·패치 본문은 기록에 남기지 않는다. off·dispose·범위 이탈로 세션이 해제되면 기록도 사라진다.
- passed는 지원 동작 통과, failed는 해당 검사의 실패, unverified는 확인 불가, held는 기존 실패·불명확한 기준선·경합 등 보류, cancelled는 취소다. proposed는 메모리 후보만 재검증된 상태다. `/blindspot patch`는 파일 해시를 다시 확인해 유효한 최신 제안만 출력한다. 외부 편집까지 포괄하는 조건부 반영이 보장되지 않아 원본 쓰기와 자동 적용은 하지 않는다. DSH 턴 종료와 검증 판정도 분리된다.

### 검증

`npm test`에 권한·메시지 제한·도구 실패·제안 폐기·패치 적용 가능성·기존 평가 자료 검사를 포함한다. tests/host/probe.cjs의 설치 검증은 임시 폴더에서 DSH의 실제 write를 호출한다. 변경 전후 원본과 제안의 차이를 확인하고 구형 명령 차단 및 v0.12.1 롤백도 점검한다. eval/pilot/probe.cjs는 격리 실험 세션에서만 verify를 승인한다. 이 평가의 관측 성공은 실제 Flash의 생성 효과를 의미하지 않는다.

## v0.12 · 세션 제어와 축소 현장 검증

`/blindspot hint exclude <id>`, `hint include <id>`, `hint reset`은 에이전트별 제외 목록을 관리합니다. 명령 실행은 플러그인을 켜지 않습니다. 변경 후 다음 입력부터 다시 선택하며 직전 지침과 미리보기를 비웁니다. 제외한 규칙은 충돌 판정과 2개·256자 한도에 포함하지 않습니다. off, 세션 폐기, 지원하지 않는 모델로의 전환 시 제외 목록을 제거합니다.

[4개 프로젝트 축소 검증](eval/field/README.md)은 `npm run field`로 실행합니다. 실제 호스트의 8개 OFF/ON 세션은 아래 패키지 검사의 install 단계에서 확인합니다. 기존 90개 파일럿 관측과 별도입니다.

## v0.11 · 규칙과 이력 유지보수

- rules/core.json 스키마 2의 instruction은 모든 언어에서 같은 번역 키를 사용합니다. signals는 작업 신호, vocabulary는 문맥 판정에 쓰는 리터럴입니다. 조사·부정 범위·어절 경계는 src/select.mjs에 둡니다. 정규식 기호가 포함된 어휘도 리터럴로 처리합니다.
- tools/catalog.mjs는 패키징 전에 규칙 ID·우선순위·신호·제외 및 충돌 참조·언어별 필수 키를 검사합니다. tests/catalog.test.mjs에서 6개 언어의 단일 및 순서가 있는 쌍 150개를 검증합니다. 승인한 5개 규칙과 지침 본문은 유지합니다.
- evidence/rounds.json은 회차별 원본 JSON의 파싱 후 JSON.stringify 기준 SHA-256, 프로젝트·단계·커밋·미커밋 건수와 허용 상태를 고정합니다. tools/rounds.mjs는 회차별 파일을 읽고 연결·순서·중복·누락을 확인합니다. 기존 원본과 원장은 그대로 보존하고 새 회차는 별도로 추가합니다.
- [5회 측정 결과](bench/scale-v0.11.json)는 `npm run bench:scale`로 재검증할 수 있습니다. [방법과 한계](bench/README.md)를 참고하세요. v0.10의 eval/pilot/observed.json은 이전 관측 자료입니다. v0.11의 새 오프라인 관측 90건도 전부 일치했습니다. 기존 배치에는 생성 당시 체크아웃을 사용합니다.

## v0.10 · 5개 규칙 대조 실험

[90회 파일럿과 재개 방법](eval/pilot/README.md)을 참고하세요. 기본 실행은 모델을 호출하지 않습니다. 기존 `npm run eval`은 36회 설계를 유지하며 새 설계는 `npm run pilot`으로 분리했습니다.

## 2회차 검증

[2회차 분석](ROUND2.md)과 [단계별 기록](evidence/round2.json)은 1회차의 111개 커밋과 분리했습니다. 실험 루트에는 10개 로컬 저장소와 각 저장소의 `deepseek-baseline`, `astra-round-1` 태그가 있어야 합니다. 이후 변경한 HEAD와 관계없이 기록된 종료 커밋까지 검증합니다.

```powershell
$root = 'C:\dev\dsh-blindspot-experiments'
npm run verify -- $root
node tools/round2.mjs $root
node replay/text.mjs $root
node replay/persistence.mjs $root
```

마지막 두 명령은 신뢰하는 실험 코드에서만 실행하세요. 임시 폴더에 스냅샷을 풀며 Git 작업 트리를 전환하지 않습니다. 문자열 검증에는 Node.js 22.18 이상, tar와 Go 모듈 캐시가 필요합니다. 저장 실패 검증은 PixelDesk·VoidRush에 설치된 node_modules를 임시 링크로 재사용하고 Chrome과 로컬 포트 24873을 사용합니다. 구버전의 예상 실패는 오류 내용까지 검사합니다. JSONL을 다시 생성할 때만 검증 명령에 `--write`를 추가합니다.

기존 36회 평가 설계의 고정 지침과 규칙별 비교는 원래 대상 3개로 한정합니다. 동적 선택에는 전체 규칙을 적용해 신규 오탐도 감지합니다. `text`와 `persist`에 대한 생성 효과는 이 평가에서 산출하지 않습니다.

## v1.0.0 패키지 검증

소스 저장소에서 Node.js와 npm, tar, PowerShell 7 및 DSH 0.3.0-rc.4를 사용합니다. npm run release는 dist에 tgz를 생성하고 실제 아카이브의 파일 목록, 소스 일치, 절대 경로와 사건 ID 포함 여부를 검사합니다. 실패한 결과물은 설치하지 마세요.

```powershell
npm test
npm run release
pwsh -NoProfile -File tests/host/smoke.ps1 -WithNaturalKorean -ReportDir dist/host
```

이전 패키지는 55918d3의 별도 체크아웃에서 npm run release로 만들 수 있습니다. 기본 검사는 package.json 및 rules/manifest.json에서 현재 버전과 롤백 버전을 읽습니다. -Package만 명시하면 버전 전환을 검사하지 않습니다. -ReportDir은 DSH 버전·패키지·실행별 JSON을 저장합니다. -WithNaturalKorean은 격리 프로필에 npm 패키지 dsh-natural-korean@1.64.0을 추가하므로 네트워크가 필요할 수 있습니다. 검증은 새 임시 프로필을 사용합니다. 계정 인증과 모델 요청은 사용하지 않습니다.

1.11.2부터 engines.dsh 고정을 제거했습니다. 등록에 필요한 API는 src/host/dsh.mjs에서 확인하며, rules/manifest.json의 host는 기존 실험의 기준 환경입니다. 새 DSH 버전은 tests/host/smoke.ps1로 검증합니다. 이전 패키지에 버전 고정이 있으면 해당 패키지의 롤백은 호환되는 환경에서만 검증하세요. plugin과 catalogSchema는 각각 패키지와 규칙 카탈로그에 일치해야 합니다. rules는 선택 로직의 버전이며 evidence는 근거를 추가한 연구 회차입니다.

AGENTS.md 검사에서는 DSH의 pre-step 단계에서 전용 표식이 한 번만 등장하는지 확인합니다. 병용 검사에서는 Natural Korean 문체 섹션과 Blindspot 구현 섹션이 각각 하나이며 순서와 본문이 유지되는지 확인합니다. 임의의 사용자 지침을 의미 단위로 비교하거나 제거하지는 않습니다.

## v0.5.0 · 작업별 지침 선택과 제외 사유

읽기와 쓰기, 금지된 동작, 단순 통계 요청을 구분합니다. 다른 문장의 미리보기 조건이 독립적인 작업을 막지 않도록 문장별로 판정합니다. `/blindspot preview`에서 선택된 지침과 제외된 후보의 이유를 볼 수 있습니다. 모델에는 선택된 본문만 전달합니다.

```powershell
node tools/rules.mjs --explain 'DB의 두 테이블 조회. 워커 재할당 후 이전 시도 결과 처리'
npm run bench
```

동적 출력은 최대 2개, 제목과 개행을 포함한 256자입니다. 글자 수와 UTF-8 바이트 수를 표시하며 Flash 1214의 정확한 토큰 수는 확인 전입니다. [회귀 사례와 성능 측정 결과](bench/README.md)를 참고하세요.

## v0.4.0 · 효과 비교 파일럿

[평가 방법과 결과](eval/README.md) · [오프라인 선택 검증](eval/routing.json)

신규 6과제에서 기본 Flash, 정적 AGENTS.md, 조건부 플러그인을 두 번씩 비교하는 실험을 준비합니다. `node eval/cli.mjs routing`으로 모델 호출 없이 지침 선택을 확인할 수 있습니다. 생성 세션과 분리된 판정기 및 실험 자료는 소스 저장소에만 있습니다. 실제 모델 효과를 확인하기 전까지 지침 세 개와 적용 범위를 유지합니다.

### 격리 검증

```powershell
npm test
pwsh -NoProfile -File tests/host/smoke.ps1 -Package dist/dsh-blindspot-1.0.0.tgz
```

호스트 검증은 새 임시 DSH_HOME에서 실행합니다. headless 실행기를 비활성화하고 실제 에이전트에 합성 사용자 입력 이벤트를 전달하여 명령 처리와 시스템 프롬프트 조립을 검사합니다. 실제 API 추론과 데스크톱 UI는 검증 범위에 포함되지 않습니다.

## v0.2.0 · 예방 규칙 선택

Node.js 22.18 이상에서 의존성 설치 없이 실행합니다. 작업 설명에 맞는 한국어 지침만 표준 출력으로 보냅니다. 선택되지 않으면 출력은 0바이트입니다. 모델 호출이나 DSH 프로필 변경은 없습니다.

```powershell
node tools/rules.mjs --task '폴더를 스캔하고 사라진 파일을 삭제해'
node tools/rules.mjs --task '작업 큐 재할당 후 이전 시도의 완료 처리 구현'
node tools/rules.mjs --signals db coupled
node tools/rules.mjs --lang ko --static
```

[규칙 원본](rules/core.json)에는 문구, 적용·제외 신호, 우선순위가 있습니다. [사건 ID와 검증 예시](evidence/rule-cases.json)는 배포에서 제외합니다. [정적 대조군 예시](examples/AGENTS.md.example)는 승인된 세 지침 전체를 같은 문구로 담습니다. 기존 AGENTS.md는 자동으로 편집하지 않습니다.

| 순위 | 규칙 | 모두 필요한 신호 | 제외 신호 | 원본 실패 → 수정 통과 |
|---|---|---|---|---|
| 1 | missing · 실패와 부재 | lookup + effect | preview, irrelevant | 01-S3-1, 02-S3-3, 07-S3-1 |
| 2 | atomic · 한 DB의 연관 쓰기 | db + coupled | distributed, preview, irrelevant | 02-S1-1, 09-S3-1 |
| 3 | stale · 지연된 요청과 최신 상태 | asyncState + ordering | independent, irrelevant | 02-S1-3, 03-S1-1 |

**선택 방식** [planTask](src/select.mjs)는 문장별 한·영 키워드와 동작을 분석합니다. 코드 블록, 백틱 안의 단어, 슬래시가 포함된 경로 형태의 단어는 제외합니다. [selectRules](src/select.mjs)는 명시적인 신호를 입력할 때 사용합니다. 두 경로 모두 우선순위·충돌·길이 제한을 적용하고 [render](src/render.mjs)로 지침을 조립합니다. 정적 대조군은 개수 제한 없이 동일한 렌더러를 씁니다.

복잡한 부정문이나 같은 문장에 섞인 여러 요청은 잘못 판정할 수 있습니다. 자동 추출이 맞지 않을 때는 CLI에서 위 표의 신호를 직접 지정할 수 있습니다. 알 수 없는 신호는 오류로 처리합니다. 현재 버전은 작업 설명만 읽고 소스나 파일 경로로 프로젝트의 의도를 추론하지 않습니다.

**승인 기준** 서로 다른 두 프로젝트에서 같은 원인군의 최초 실패 및 수정 후 통과가 확인되고, 규칙별 적용 예시 2개와 제외 예시 2개를 테스트해야 합니다. 이 조건은 npm test에서 검사합니다. 승인 상태는 실험에 사용할 수 있다는 뜻이며 예방 효과의 실측은 별도 단계입니다. 원래 후보였던 재시도·체크포인트 복구는 같은 조건을 충족할 때까지 보류합니다. 모델 판별과 호스트 연결은 src/host/dsh.mjs에서 처리합니다.

## v0.1 기반 · 실험 데이터 분석

첫 회차의 10개 저장소, 60개 단계 보고, 111개 커밋과 무커밋 사건 1건을 다룹니다. 연구 자료와 도구는 소스 저장소에서만 제공하며 설치 패키지에서 제외합니다.

- [반복 오류와 재현 결과](FINDINGS.md)
- [프로젝트별 단계·사건 목록](evidence/ledger.md)
- [단계 판정과 분류 원본](evidence/review.json) · [Git 대조 결과](evidence/events.jsonl)

### 조회하기

Node.js 22.18 이상이면 별도 패키지 설치 없이 저장소 루트에서 실행할 수 있습니다.

```powershell
npm test
node tools/report.mjs
node tools/report.mjs --limits
node tools/report.mjs --cause missing
node tools/report.mjs --id 07-S4-1
node tools/report.mjs --replay
```

### 로컬 Git과 대조하기

실험 폴더 아래에 01-SyncTwin부터 10-PulseBoard까지 원래 이름의 저장소 10개와 각 deepseek-baseline 태그, 첫 회차 종료 커밋이 필요합니다. 현재 HEAD가 앞으로 이동해도 고정된 종료 커밋까지만 읽습니다. 원본 저장소에 체크아웃이나 쓰기를 수행하지 않습니다.

```powershell
$root = 'C:\dev\dsh-blindspot-experiments'
npm run verify -- $root
```

기록을 의도적으로 다시 생성할 때만 다음 명령을 사용합니다.

```powershell
npm run collect -- $root
node tools/report.mjs --ledger | Set-Content -Encoding utf8 evidence/ledger.md
npm test
```

### 분류와 근거

1. review.json은 사람이 검토한 회차별 고정 자료입니다. 단계별 최종 보고에서 수정 해시와 검증 범위를 추출하고 Git 제목·변경 파일·대표 패치에 따라 주된 원인군 하나를 붙였습니다. 단계 2의 HEAD 유지 보고에 재등장한 두 해시는 최초 수정 단계에만 연결했습니다. 대화 원문·계정·인증 자료는 수집하지 않습니다.
2. tools/collect.mjs는 전체 SHA, 부모 연결, 기준 태그, 순서와 중복을 확인합니다. tools/index.mjs는 각 변경 파일의 직전 Git 객체를 최초 태그와 비교하고 파일별 추가·삭제 행 수와 테스트 경로 여부를 기록합니다. 바이너리 행 수는 null입니다. 이름 변경은 삭제와 추가로 표시됩니다.
3. id는 프로젝트 번호, 단계, 보고 내 항목 순번입니다. sha가 null인 항목은 원복된 사건입니다. check는 해당 단계 전체의 보고 요약이고 replay는 직접 재현한 경우에만 붙습니다. source는 파일 변경 이력의 지표입니다. 새 파일을 포함하더라도 다른 선행 편집이 없으면 no-prior-change입니다. needs-review는 이미 바뀐 파일이나 앞 단계에 추가된 파일이 있음을 뜻합니다. 테스트 파일 안의 구현이나 Rust 인라인 테스트는 경로만으로 식별할 수 없습니다.
4. 같은 cause는 프로젝트마다 한 번만 빈도에 반영합니다. 사건 개수, 커밋 수, 독립적인 결함 수를 구분합니다. 단일 원인에서 나온 여러 변경은 사건 ID로 추적할 수 있습니다. 미수행과 범위 제한을 결함 0건으로 해석하지 않습니다.

### 격리 재현

PowerShell 7, Git, tar, 각 언어 도구와 미리 캐시한 의존성이 필요합니다. 신뢰하는 원본 저장소로만 실행하세요. git archive로 만든 임시 복사본에서 테스트 코드를 실행하며 가상 데이터와 로컬 도구를 사용합니다. OS 수준 샌드박스는 아닙니다. Rust는 스냅샷별 독립 빌드로 시간과 임시 공간이 많이 필요합니다.

```powershell
pwsh -NoProfile -File replay/verify.ps1 -Root $root -Suite go
pwsh -NoProfile -File replay/verify.ps1 -Root $root -Suite teamforge
pwsh -NoProfile -File replay/verify.ps1 -Root $root -Suite quickindex
```

TeamForge는 Node.js 26.15.1과 npm 오프라인 캐시, 임시 내장 PostgreSQL에서 검증했습니다. 수정본의 enterprise.test.ts를 원본에 이식할 때 markJobSucceeded 호출 두 곳만 예전 인자 형식인 job.id로 변환합니다. 단언과 제품 코드는 보존합니다.

원본은 지정된 실패가 실제 발생해야 검증을 통과합니다. 수정본은 같은 테스트가 통과해야 합니다. 07-S4-1은 원본 실패만 확인합니다. 검증 실패 시 인덱스를 자동으로 바꾸지 않습니다. 이번 회차의 정확한 개수와 선형 이력 검사는 의도적으로 고정했습니다. 새 회차는 기존 기준점을 보관하고 별도 자료로 시작하세요.
