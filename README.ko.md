# Blindspot · v1.21.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot은 DeepSeek Harness에서 모델이나 제공자에 관계없이 작업에 맞는 구현 지침을 자동으로 추가합니다. 조회 실패와 빈 결과 구분, 연관된 DB 쓰기의 트랜잭션 처리, 늦게 도착한 응답 처리를 안내합니다.

`text`는 검색 결과를 강조하거나 이름 길이를 제한할 때 문자 경계와 접미사가 유지되는지 확인하도록 안내합니다. 눈에 보이는 글자 수를 제한할 때는 `Intl.Segmenter`가 있는 환경과 없는 환경에서 복합 이모지와 `क्ष` 같은 인도계 문자 결합(유니코드 GB9c)을 테스트하세요. 미지원 환경에서는 글자 경계를 보존하는 폴리필을 사용하세요. 선택적 코드 포인트 검증은 이 경계까지 확인하지 않습니다.

1.12부터 지침 2개·256자 제한은 프롬프트에만 적용됩니다. 한도 때문에 `text` 지침이 빠져도 관련 폴리필 검사는 계속됩니다. 규칙을 끄면 검사도 꺼집니다.

`text` 규칙이 적용되면 JavaScript 답변과 승인된 JS 파일 전체 쓰기를 자동으로 분석합니다. 코드를 실행하지 않습니다. 현재 요청의 경고는 `/blindspot status`에서 확인하세요. `/blindspot results`의 `polyfill` 값은 `new Intl.Segmenter()`의 대체 구현 누락이 의심되면 `missing-fallback`, 판단이 어려우면 `unverified`, 진단이 없으면 `null`입니다. 검사 한도는 입력당 UTF-16 코드 단위 65,536개입니다. 실제 동작은 API를 끈 상태에서 별도로 테스트하세요.

`const C = Intl.Segmenter; new C()`처럼 같은 범위에서 직접 선언한 별칭은 생성자를 호출한 위치에 경고를 표시합니다. 가드나 대체 구현이 있거나 참조가 불확실하면 판정을 보류합니다.

1.13부터 `polyfillReport.state`로 미실행(`not-run`)과 대상 없음(`no-target`)을 구분합니다. `details`에 원문 없이 사유, 입력 출처, 1부터 시작하는 블록·행·열을 최대 32건 기록하고 초과 건수는 `omitted`에 표시합니다. 파싱 실패, 미지원 TS/JSX, 용량 초과, 외부 폴리필 가능성은 판정을 보류합니다.

확장 진단은 승인된 단일 편집이 성공하고 해시가 일치할 때만 최종 JS 파일을 검사합니다. 승인된 세 파일의 저장 흐름은 `persist` 참조 모형으로 거부·예외·재시도를 점검합니다. 프로젝트 코드를 실행하거나 패치를 선택하지 않습니다. `extendedChecks`를 끄면 기존 검사만 유지됩니다.

확장 검사에서 **늦은 응답 검사**를 켜고 `stale` 규칙을 유지하세요. 기본값은 꺼짐입니다. 관련 답변과 승인된 JS 쓰기·편집에서 단일 동기 작업 갱신 함수를 `open`, `worker`, `round`의 8가지 조합으로 검사합니다. 늦은 응답이 반영되면 패널과 `/blindspot results`에 재현 입력 한 개가 표시됩니다. 해석할 수 없는 경로는 판정을 보류하며 코드를 실행하거나 수정하지 않습니다.

공식 계정과 Command Code의 비용 기록을 분리합니다. 호스트·빌드·추론 강도·사용량이 불명확하면 고정 정책을 유지합니다. 오프라인 지침 선택 결과로 코드 품질이나 토큰 절감 효과를 판단할 수 없습니다.

세션 패널에서 명령어 없이 대체 구현 진단 근거와 다음 조치를 확인할 수 있습니다. 현재 세션을 식별할 수 없는 호스트에서는 `/blindspot results`를 사용하세요.

표시할 진단과 비용 비교가 모두 없으면 패널은 비어 있습니다. 조회에 실패하거나 5초가 지나면 **다시 시도**로 현재 세션의 진단만 새로 불러올 수 있습니다. 모델을 다시 호출하지 않습니다.

`persist`는 로컬 저장 실패 후 성공 표시나 잔액 변경이 남는지 점검합니다.

`batch`는 SQL·IndexedDB의 반복 조회 작업에서 고유 키 일괄 조회와 결과 비교를 안내합니다. 쿼리를 직접 실행하지 않습니다.

`parity`는 미리보기와 실행, 견적과 주문 확정에서 공통 조건을 재사용하고 실행 직전 다시 검증하도록 안내합니다.

미리보기와 CLI `--explain`에서 동일한 규칙 ID, 제외 코드, 삽입 길이(유니코드 코드 포인트·UTF-8 바이트)를 확인할 수 있습니다.

## 설치

**npm · 1.11.2**  ·  **1.21.0 (.tgz)**  ·  **자동 지침 및 설정 화면**

`npm view dsh-blindspot@latest version`으로 공개 버전을 확인하세요. 아래 명령은 새 진단 기능이 없는 1.11.2를 설치합니다. npm에 1.21.0이 올라오기 전에는 로컬 압축 파일을 사용하세요.

1.11.2부터 시작할 때 필요한 DSH 기능을 확인합니다. 하네스 업데이트 후에도 해당 API가 호환되면 계속 사용할 수 있습니다.

`desktop`을 실제 프로필 이름으로 바꾼 뒤 [npm에서 Blindspot](https://www.npmjs.com/package/dsh-blindspot)을 설치하세요.

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

오프라인 설치 시에는 압축 파일을 계속 보관할 폴더에서 PowerShell을 여세요. 소스에서 직접 빌드하려면 저장소에서 `npm run release`를 실행한 뒤 `dist` 폴더로 이동하세요.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.21.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

DSH를 재시작하면 모든 모델에서 지침이 자동으로 적용됩니다. **설정 → Blindspot**에서 자동 지침, 지침 언어, 개별 규칙을 변경할 수 있습니다. 변경 사항은 다음 요청부터 적용됩니다.

## 사용 예시

```text
/blindspot lang ko
/blindspot preview PostgreSQL의 두 테이블에 주문과 결제를 함께 저장해
```

현재 세션에서 잠시 끄려면 `/blindspot off`, 프로필 설정으로 돌아가려면 `/blindspot auto`를 사용하세요. 파일 검증과 교정안 제시에는 별도 승인이 필요합니다. 모델이나 제공자를 바꾸면 파일 승인이 해제됩니다. 비용 자동 최적화 대상 · DeepSeek Flash 1214.

`/blindspot on`은 권한을 부여하지 않습니다. 아래 두 모드 중 하나를 선택하고 파일 경로를 확인하세요. 신뢰하는 파일에서 `limit`이 유니코드 코드 포인트 수일 때만 60초 안에 표시된 `/blindspot approve <코드>`를 실행하세요.

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify`는 승인한 로컬 JS 파일의 DSH `write`와 단일 `edit`를 검사합니다. `repair`는 변경당 교정안 한 개를 메모리에서 재검증합니다. 두 모드 모두 파일을 수정하거나 프로젝트 코드를 실행하지 않습니다. `/blindspot results`로 최근 32건을, `/blindspot patch`로 최신 교정안을 확인하세요. `/blindspot off`는 승인과 기록을 지웁니다.

승인별 기본 동시 검증 수는 1입니다. 서로 다른 파일 집합을 동시에 검사하려면 참여하는 각 세션에서 `/blindspot parallel 2` 또는 `4`를 설정하세요. 가장 낮은 활성 한도를 따릅니다. 범위가 겹치면 DSH 쓰기는 그대로 진행하고 판정은 보류합니다. `/blindspot parallel 1`로 해당 승인 세션을 직렬 검증으로 되돌립니다.

`/blindspot on repair label.js --compare`로 새로 승인하면 동일 원본에서 최대 두 후보를 검사합니다. `/blindspot patch`는 통과한 후보 중 삽입·삭제 바이트 합이 가장 작은 패치를 보여 줍니다. 동률이면 `/blindspot patch 1`과 `/blindspot patch 2`로 각각 확인하세요. 옵션을 빼고 다시 승인하면 단일 후보 방식으로 돌아갑니다.

변경 전후에 같은 검사를 각각 두 번 실행합니다. 통과에서 실패로 바뀐 경우만 새 회귀로 봅니다. 기존 실패나 원인이 불분명하거나 결과가 일관되지 않은 실패에는 패치를 제안하지 않습니다. 새로 만든 것이 확인된 파일(`created`)에는 교정안을 제안할 수 있습니다.

단일 검사로 복귀 → `/blindspot attribution off` · ↩ `/blindspot attribution on`

같은 승인 세션에서 파일 내용이 같고 검사에 통과한 경우에만 결과를 재사용합니다. 첫 적중부터 32회 간격으로 전량 검사와 대조합니다. `/blindspot reuse off`로 전량 검사로 돌아가고 `/blindspot reuse on`으로 재사용을 켭니다.

기본값 `/blindspot trim observe`는 안내를 유지하면서 줄일 수 있는 바이트만 집계합니다. `/blindspot trim on`을 켜면 `truncateLabel`을 명시한 작업에서 검사 통과 후 최대 60초간 후속 안내의 유니코드 자르기 부분만 생략합니다. 강조와 접미사 안내는 유지합니다. `/blindspot trim off`로 전체 문구를 복원합니다. 결과는 UTF-8 바이트 기준이며 과금 토큰은 측정하지 않습니다.

최대 16 KiB의 `.js` 또는 `.mjs` 상대 경로 하나를 선택합니다. 경로를 생략하면 `label.js`입니다. 지원 대상은 아래 함수만 있는 모듈과 그 교정 형태입니다. `limit`은 음이 아닌 정수입니다. 다른 구현, 셸 편집 및 외부 변경은 검증을 보장하지 않습니다.

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## 세션별 규칙 설정

구형 `exclude`, `include`, `reset` 앞에 `hint`를 붙이세요. 규칙을 끄면 해당 지침과 연동 진단이 중단됩니다. 승인한 파일 검증과 패치 미리보기는 별도로 유지됩니다.

`/blindspot hint exclude atomic`으로 중복 규칙을 끄고 `/blindspot hint include atomic`으로 복구하세요. `/blindspot status`에서 ID를 확인할 수 있습니다. `/blindspot hint reset`은 제외 목록만 비우고, `/blindspot off`는 목록을 비우면서 플러그인을 끕니다.

## 언어

`/blindspot lang ko`로 현재 세션의 언어를 지정합니다. `auto`로 되돌리면 DSH 설정과 환경 변수를 차례로 확인하고, 사용할 수 있는 언어가 없으면 영어로 표시합니다. 규칙 CLI에서는 `--lang`을 사용하세요.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang ko --task "PostgreSQL의 두 테이블에 주문과 결제를 함께 저장해"
```

## 업데이트, 롤백 및 제거

이전 패키지를 보관하고 같은 프로필에 새 파일을 설치한 뒤 재시작하여 버전을 확인하세요. 되돌리려면 아래 두 명령을 실행하고 재시작하세요. 마지막 명령은 플러그인을 제거합니다.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.20.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## 제한 사항

요청당 최대 두 개, 합계 256자까지 지침을 추가합니다. 키워드 기반이라 문맥을 잘못 판단할 수 있습니다. 별도 모델 호출이 없고 요청 원문을 저장하지 않습니다. 지침은 입력량에 포함되므로 `AGENTS.md`에 같은 문구를 중복해서 넣지 마세요. 코드 품질 개선 효과는 아직 측정 전입니다.

## `--bundle`

같은 폴더의 세 파일을 UI·저장 어댑터·상태 순서로 승인합니다. 아래 동기식 예제의 정해진 형태만 지원합니다. 예제는 교정이 필요한 코드입니다. 롤백·재시도·중복 부작용을 함께 검사하고 묶음 패치만 제안합니다. 자동 적용하지 않습니다.

~~~text
/blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare
~~~

`ui.mjs`

~~~js
import {save} from './store.mjs';
import {apply} from './state.mjs';
export function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)}
~~~

`store.mjs`

~~~js
export function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true}
~~~

`state.mjs`

~~~js
export function apply(state,id){state.push(id)}
~~~

## `--journal`

기록은 선택 사항입니다. 재시작 후 같은 범위와 옵션으로 다시 승인하세요. 재개 시 쓰기를 반복하지 않고 파일을 재검사합니다. 부분 반영과 외부 변경은 보류합니다. 기록을 꺼도 기존 항목은 남습니다. resolve는 지정한 기록만 삭제합니다. 원본이나 삭제된 바이트는 복구할 수 없습니다.

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

실제 반영된 결과에서 새 중대 회귀가 반복되면 해당 프로젝트의 수정기 버전만 중지합니다. 검증과 지침은 계속됩니다. `/blindspot guard`로 확인하고 `/blindspot guard recheck <transform>`으로 재검사하세요. 통과 후 새 승인이 필요합니다. `--journal` 사용 시 중지 기록은 재시작 후에도 유지됩니다. 감시 오류가 발생하면 검증만 수행합니다.

## `/blindspot cost`

세션 패널과 `status`에서 fixed / trial 검증 성공당 토큰, 유효 쌍, 현재 또는 직전 작업의 후속 요청 수와 판정 이유를 확인하세요. 생략 바이트와 첫 제출 A/B/C 실험은 자동 선택 근거에 포함하지 않습니다.

승인 후 작업 전에 `/blindspot cost start`, 마지막 응답 후 `/blindspot cost finish`를 실행하세요. 재요청은 같은 작업에 포함하고 `/blindspot cost`로 결과를 확인하세요. 비교하려면 동일한 시작 상태와 첫 요청으로 `cost fixed`와 `cost trial`을 순서대로 실행하고 각각 종료하세요. 최소 3쌍에서 검증 성공당 총토큰이 15% 이상 줄고 완료율이 유지되며 중대 회귀가 없어야 자동 선택합니다. 사용량이 누락되면 고정 정책을 사용합니다. 추가 모델 호출은 없습니다.
