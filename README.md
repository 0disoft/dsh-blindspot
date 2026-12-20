# dsh-blindspot

DeepSeek 4.1 Flash 1214가 코드 작성 중 반복해서 놓치는 부분을 보완하는 DeepSeek Harness 플러그인.

여러 프로젝트의 초기 구현과 검증된 수정 내역을 비교해 반복되는 실수와 발생 조건을 정리하고, 이를 플러그인의 개발 지침에 반영합니다.

## v0.2.0 · 예방 규칙 선택

Node.js 22.18 이상에서 의존성 설치 없이 실행합니다. 작업 설명에 맞는 한국어 지침만 표준 출력으로 보냅니다. 선택되지 않으면 출력은 0바이트입니다. 모델 호출이나 DSH 프로필 변경은 없습니다.

```powershell
node tools/rules.mjs --task '폴더를 스캔하고 사라진 파일을 삭제해'
node tools/rules.mjs --task '작업 큐 재할당 후 이전 시도의 완료 처리 구현'
node tools/rules.mjs --signals db coupled
node tools/rules.mjs --static
```

[규칙 원본](rules/core.json)에는 문구, 적용·제외 신호, 우선순위, 사건 ID, 양성·음성 예시가 있습니다. [정적 대조군 예시](examples/AGENTS.md.example)는 승인된 세 지침 전체를 같은 문구로 담습니다. 기존 AGENTS.md는 자동으로 편집하지 않습니다.

| 순위 | 규칙 | 모두 필요한 신호 | 제외 신호 | 원본 실패 → 수정 통과 |
|---|---|---|---|---|
| 1 | missing · 실패와 부재 | lookup + effect | preview, irrelevant | 01-S3-1, 02-S3-3, 07-S3-1 |
| 2 | atomic · 한 DB의 연관 쓰기 | db + coupled | distributed, preview, irrelevant | 02-S1-1, 09-S3-1 |
| 3 | stale · 지연된 요청과 최신 상태 | asyncState + ordering | independent, irrelevant | 02-S1-3, 03-S1-1 |

**선택 방식** [detectSignals](src/select.mjs)는 한·영 키워드를 찾습니다. 코드 블록, 백틱 안의 단어, 슬래시가 포함된 경로 형태의 단어는 제외합니다. [selectRules](src/select.mjs)는 규칙별 제외 조건을 우선하고, 승인된 규칙을 우선순위에 따라 최대 2개 선택합니다. [render](src/render.mjs)는 선택된 지침만 조립합니다. 정적 대조군은 개수 제한 없이 동일한 렌더러를 씁니다.

키워드 방식은 문장 간 관계나 부정문 전체를 이해하지 못합니다. 혼합 요청의 한 절에서 발견한 제외 조건이 다른 절에도 적용될 수 있습니다. 자동 추출이 맞지 않을 때는 위 표의 신호를 직접 지정할 수 있습니다. 알 수 없는 신호는 오류로 처리합니다. 현재 버전은 작업 설명만 읽고 소스나 파일 경로로 프로젝트의 의도를 추론하지 않습니다.

**승인 기준** 서로 다른 두 프로젝트에서 같은 원인군의 최초 실패 및 수정 후 통과가 확인되고, 규칙별 적용 예시 2개와 제외 예시 2개를 테스트해야 합니다. 이 조건은 npm test에서 검사합니다. 승인 상태는 실험에 사용할 수 있다는 뜻이며 예방 효과의 실측은 별도 단계입니다. 원래 후보였던 재시도·체크포인트 복구는 같은 조건을 충족할 때까지 보류합니다. 모델 판별과 호스트 연결은 v0.3 범위입니다.

## v0.1 기반 · 실험 데이터 분석

첫 회차의 10개 저장소, 60개 단계 보고, 111개 커밋과 무커밋 사건 1건을 다룹니다. 런타임 플러그인 설치나 지침 주입은 아직 제공하지 않습니다.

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
