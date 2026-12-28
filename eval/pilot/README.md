# Flash 1214 실험 v2 · 10과제, 90회

판정 **hold / incomplete**. [규칙 0.15.0의 DSH 0.4.0-rc.1 관측](observed-r3.json)은 독립 세션 90개에서 지침 ID와 본문 해시가 모두 일치했다. 모델 제출은 0건이다. 합성 구현으로 판정기를 검증한 수치는 모델 결과에 포함하지 않는다. 기존 [36회 실험](../README.md)은 별도 명령과 과제로 유지한다.

| 규칙 | 대상 | 대조 |
|---|---|---|
| missing | buoy · 중단된 부표 목록 수신 | map · 구역 빈도 |
| atomic | voucher · 차감 실패 후 재시도 | catalog · 미사용 ID 조회 |
| stale | print · 재배정 전 인쇄 응답 | meters · 워커 통계 |
| text | label · 이모지와 두 자리 접미사 | counts · 코드 포인트 수 |
| persist | tickets · 저장 거부와 예외 | display · 마지막 유효 잔액 |

각 과제는 ABC/BCA/CAB를 한 번씩 거치며 시작 순서는 과제마다 순환한다. A에는 지침이 없다. B는 실제 AGENTS.md를 pre-step에서 읽어 다섯 규칙을 확인한다. C는 사용자 메시지 이벤트 후 실제로 조립된 dsh-blindspot 섹션을 관측한다. 동일한 한국어 사용자 요청과 관측한 지침 본문만 DSH의 단발성 모델 요청에 사용한다. B와 C 모두 system 필드에 본문만 전달해 지침 양과 선택을 비교한다. 전체 에이전트 루프, 다른 시스템 섹션, 파일 지침 래퍼, 도구 호출은 제외한다. 10개 과제의 반복 파일럿이며 제품 전반의 결함 감소율을 추정할 수 없다.

## 모델 호출 없는 검증

저장소 루트에서 Node.js, DSH 0.3.0-rc.4와 PowerShell 7을 사용한다. 작업 폴더는 저장소 바깥의 새 경로여야 한다.

```powershell
npm run release
$batch = Join-Path $env:TEMP ('blindspot-' + [guid]::NewGuid())
node eval/pilot/cli.mjs prepare $batch
pwsh -NoProfile -File eval/pilot/host.ps1 -Batch $batch
node eval/pilot/cli.mjs inspect $batch
```

prepare는 기본 호출 수와 예산을 0으로 고정한다. inspect는 제출 코드를 실행하지 않는다. 매니페스트에는 버전, 언어, 모델, 호출 제한, 과제별 입력·지침 해시와 채점 파일 해시가 들어간다. 관측값의 ID는 실제 지침의 각 줄을 승인된 원문과 역대조해 계산한다. 원문이 다르거나 모르는 규칙이면 중단한다.

## 계정 사용과 비용

실행 전에 계정의 과금 조건과 허용 한도를 확인한다. 기존 프로필 설정은 바꾸지 않는다. Live 모드에서만 DSH의 저장된 계정 인증 경로를 격리 프로필에 연결한다. 개인 키를 실험 폴더에 복사하지 않는다. 요청은 deepseek-account/deepseek-flash로만 보낸다. 1214는 사용자가 확인한 별칭이며 서버 빌드를 독립적으로 판별하지 못한다.

아래 변수는 승인된 호출 수(최대 90), 총 예산과 호출당 최대 예약액이다. 금액 단위는 1 USD의 백만분의 1이다. 최악의 호출 비용을 상한으로 예약하고 잔여 한도로 다음 요청을 감당할 수 없으면 멈춘다. 이 방식은 공급자의 실제 청구 금액을 읽거나 제한하지 못한다. 검증된 단가 또는 공급자 쪽 한도가 없으면 실제 비용 상한을 보장할 수 없다. 호출당 출력 상한은 2,048토큰이고 시간 제한은 180초다.

```powershell
$liveBatch = Join-Path $env:TEMP ('blindspot-live-' + [guid]::NewGuid())
$approval = node eval/pilot/cli.mjs prepare $liveBatch $calls $maxMicros $perCallMicros | ConvertFrom-Json
pwsh -NoProfile -File eval/pilot/host.ps1 -Batch $liveBatch
node eval/pilot/cli.mjs inspect $liveBatch
# 예산과 90개 관측 결과를 확인한 뒤 실행
pwsh -NoProfile -File eval/pilot/host.ps1 -Batch $liveBatch -Live -BudgetHash $approval.budgetHash
```

한 배치에는 실행기 한 개를 사용한다. 각 요청 직전에 attempts 파일을 배타적으로 생성한다. 중단 후 같은 실행 명령은 미시도 슬롯만 처리한다. 실패·미응답을 자동 재청구하지 않으며 시도 기록이 있고 제출이 없으면 미완료로 남긴다. 실험 디렉터리와 임시 프로필은 로컬에 보존되므로 공유하지 않는다.

## 결과 판정

제출물을 검토한 뒤 신뢰하는 격리 환경에서 `node eval/pilot/cli.mjs compare $liveBatch`를 실행한다. 제출 코드가 별도 권한 제한 Node 프로세스에서 실행된다. OS 샌드박스와 동일한 격리를 제공하지 않는다. 결과에는 제출 소스가 포함되지 않는다.

- outcomes는 동일 과제·반복의 C를 A 및 B와 각각 비교한 전체 통과 기준 승·무·패·미판정과 신규 실패를 표시한다. byRule은 표적 회귀의 방향성만 본다.
- arms는 기능·회귀·완전 통과, 입력 및 출력 토큰과 소요 시간의 중앙값을 제공한다. 입력은 미캐시·캐시 읽기·쓰기의 합계다. 지침만의 실제 토큰이 제공되지 않으면 null을 유지한다. 지침이 비어 있는 경우만 0이다.
- 완전한 30쌍에서 C의 표적 실패가 A보다 적고 B 대비 기능 손실 및 신규 실패가 없어야 한다. B보다 표적 실패가 적거나 실제 지침 토큰이 25% 이상 줄어야 한다. 관측 누락, 실제 선택 불일치, 미채점, 시간 초과는 보류한다.

## v1.16 공급자별 관측

기존 `observed.json`은 DSH 0.3.0-rc.4에서 수집한 과거 표본이다. 새 호스트에서는 다음처럼 공급자별로 빈 경로를 사용한다. 기본 호출 한도는 0이다. Command Code는 오프라인 관측 전용이다.

```powershell
npm run release
foreach ($provider in 'deepseek-account','commandcode') {
  $batch = Join-Path $env:TEMP ("pilot-$provider-" + [guid]::NewGuid())
  node eval/pilot/cli.mjs prepare $batch --host (dsh --version) $provider medium
  pwsh -NoProfile -File eval/pilot/host.ps1 -Batch $batch
  node eval/pilot/cli.mjs compare $batch
}
```

호스트·공급자·모델·요청 추론 강도·언어·플러그인·규칙 버전이 배치에 고정된다. 오프라인 관측은 요청 설정을 사용하지만 서버의 모델 빌드를 확인하지 않으므로 build는 null이다. task당 세 번씩 순서를 바꿔 A(무지침), B(정적), C(동적)를 같은 프롬프트로 비교한다. routing의 오탐률은 C의 유효한 대조 과제 중 지침이 주입된 비율이다. 관측 보류율과 모델 코드의 판정 보류율은 별개다.

metrics의 성공률은 시도 전체를 분모로 사용한다. 중단·오류·시간 초과도 시도이며, 사용량 미확인 시 전체 토큰과 성공당 비용은 null이다. knownTokens는 확인한 부분합이고 reservedMicros는 시도별 예산 예약액이다. 실제 요금으로 해석하지 않는다. decision은 코드 판정기 결과이고 pilotDecision은 빌드·사용량·모든 조건의 완료까지 확인한다.

## v1.21.0 판정과 측정 범위

[오프라인 기록](v1.21.json)에서 DSH 0.4.0-alpha.2의 공식 계정과 Command Code가 각각 90/90개 지침 해시를 재현했다. 동적 대조군은 각각 0/15건 오탐이었다. 두 배치 모두 예산과 모델 시도는 0이다. 실제 품질과 절감률은 미측정이며, 과거 배치와 합산하지 않는다.

- metrics는 조건별 첫 제출 완전 통과율과 성공당 총 토큰을 보여 준다. unstarted는 미시도, incomplete는 시도했으나 채점하지 못한 수, missingObservations는 오프라인 관측 누락·무효 수다. 혼합 빌드의 비율과 성공당 토큰은 해당 조건에서 비워 두며 strata에서 공급자·실측 빌드·조건별로 확인한다.
- newFailures는 동일 과제·반복에서 A 또는 B가 통과했지만 C가 실패한 건수다. completeTriples가 0이면 회귀 여부를 판단할 수 없다. sensitivity는 세 조건이 매번 채점된 과제에서 C의 완전 통과율 차이를 과제별로 평균한다. leaveOneTaskOut은 과제 하나의 반복 전체를 차례로 제외한 최솟값과 최댓값이다. 통계적 신뢰구간이 아니다.
- 단발 실험은 재시도를 하지 않는다. followUpRequests의 null은 미관측을 뜻한다. 후속 수정은 별도 동의된 표본에서만 추적한다. 세션 비용 기록의 후속 요청은 사용자가 같은 비용 작업에서 추가로 보낸 요청이며, 내부 도구 실행 횟수와 다르다.
- pilotDecision이 candidate여도 이 90슬롯 보고서의 releaseDecision은 hold다. 미리 동결한 별도 미사용 과제에서 같은 경향을 확인하기 전까지 효과를 일반화하지 않는다. 이 결과는 세션의 fixed / trial 정책을 바꾸지 않는다.
