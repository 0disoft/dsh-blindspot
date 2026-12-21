# 개발 및 평가 안내

## v0.12 · 세션 제어와 축소 현장 검증

`/blindspot exclude <id>`, `include <id>`, `reset`은 에이전트별 제외 목록을 관리합니다. 명령 실행은 플러그인을 켜지 않습니다. 변경 후 다음 입력부터 다시 선택하며 직전 지침과 미리보기를 비웁니다. 제외한 규칙은 충돌 판정과 2개·256자 한도에 포함하지 않습니다. off, 세션 폐기, 지원하지 않는 모델로의 전환 시 제외 목록을 제거합니다.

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

## v0.12.0 패키지 검증

소스 저장소에서 Node.js와 npm, tar, PowerShell 7 및 DSH 0.3.0-rc.4를 사용합니다. npm run release는 dist에 tgz를 생성하고 실제 아카이브의 파일 목록, 소스 일치, 절대 경로와 사건 ID 포함 여부를 검사합니다. 실패한 결과물은 설치하지 마세요.

```powershell
npm test
npm run release
pwsh -NoProfile -File tests/host/smoke.ps1 -WithNaturalKorean -ReportDir dist/host
```

이전 패키지는 61ee890의 별도 체크아웃에서 npm run release로 만들 수 있습니다. 기본 검사는 package.json 및 rules/manifest.json에서 현재 버전과 롤백 버전을 읽습니다. -Package만 명시하면 버전 전환을 검사하지 않습니다. -ReportDir은 DSH 버전·패키지·실행별 JSON을 저장합니다. -WithNaturalKorean은 격리 프로필에 npm 패키지 dsh-natural-korean@1.64.0을 추가하므로 네트워크가 필요할 수 있습니다. 검증은 새 임시 프로필을 사용합니다. 계정 인증과 모델 요청은 사용하지 않습니다.

호스트 버전 범위는 package.json의 engines.dsh로 DSH 로더에 전달합니다. rules/manifest.json의 host·plugin·catalogSchema가 패키지와 일치해야 등록합니다. rules는 마지막으로 선택 로직이 바뀐 버전이며 evidence는 근거를 추가한 연구 회차입니다. 모델 별칭은 계정별 확인값입니다. 자동으로 다른 별칭을 허용하지 않습니다.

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
pwsh -NoProfile -File tests/host/smoke.ps1 -Package dist/dsh-blindspot-0.12.0.tgz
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
