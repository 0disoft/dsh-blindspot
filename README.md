# dsh-blindspot

DeepSeek 4.1 Flash 1214가 코드 작성 중 반복해서 놓치는 부분을 보완하는 DeepSeek Harness 플러그인.

여러 프로젝트의 초기 구현과 검증된 수정 내역을 비교해 반복되는 실수와 발생 조건을 정리하고, 이를 플러그인의 개발 지침에 반영합니다.

## v0.6.0 · 5분 설치 안내

DSH `0.3.0-rc.4`와 `deepseek-account/deepseek-flash` 조합을 지원합니다. 이 계정에서 확인한 모델 별칭은 4.1 Flash 1214를 가리킵니다. 제공자가 별칭의 실제 대상을 변경해도 플러그인이 빌드 번호를 자동으로 확인할 수는 없습니다.

1. PowerShell에서 `dsh --version`을 확인합니다. 버전이 다르면 설치를 보류하세요. 설치 파일을 장기 보관할 폴더에 두고 해당 폴더에서 아래 명령을 실행합니다. desktop은 사용 중인 프로필 이름에 맞춥니다.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-0.6.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

2. DSH를 재시작하고 지원 모델을 선택합니다. `/blindspot status`로 버전과 OFF 상태를 확인합니다.
3. `/blindspot preview DB에 두 테이블을 함께 저장해`를 입력하면 atomic 지침을 미리 볼 수 있습니다. 미리보기는 세션을 활성화하지 않습니다.
4. `/blindspot on`으로 현재 세션에서 켭니다. 다음 사용자 요청부터 적용되며 `/blindspot preview`로 마지막 선택과 제외 이유를 확인합니다.
5. `/blindspot off`로 비활성화합니다. 다른 세션이나 재시작한 세션은 별도로 켜야 합니다.

## 업그레이드와 되돌리기

기존 v0.5.0을 사용 중이면 이전 설치 파일을 보관하고 위와 같은 프로필에 새 파일을 추가합니다. 재시작 후 status에서 v0.6.0을 확인합니다. 되돌리려면 이전 파일을 다시 추가하고 재시작합니다. v0.5.0의 status에는 버전이 표시되지 않으므로 설치 목록을 확인합니다.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-0.5.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
dsh plugin --profile $targetProfile list dsh-blindspot
```

완전히 제거하려면 다음 명령을 실행한 뒤 DSH를 재시작합니다.

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## 적용 범위와 한계

- 읽기 실패와 정상 부재, 연관된 DB 쓰기, 지연된 요청 처리에 관한 규칙을 작업 내용에 따라 최대 두 개, 합계 256자까지 삽입합니다. 키워드 기반 선택은 복잡한 문장에서 잘못 판단할 수 있습니다.
- 추가 모델 요청은 없습니다. 선택된 지침은 호스트의 입력량에 포함됩니다. 플러그인은 요청 원문을 별도로 보관하지 않습니다. OFF와 제거는 기존 대화 기록을 지우지 않습니다.
- Natural Korean은 문체, Blindspot은 구현 지침을 담당합니다. 프로젝트 AGENTS.md에 동일한 예방 문구를 수동으로 넣으면 중복될 수 있습니다. 정적 지침을 비교할 때는 Blindspot을 끄세요.
- 모델 품질 향상과 정확한 토큰 비용은 아직 측정 전입니다. 소스 저장소의 DEVELOPMENT.md에서 실험·검증 방법을 확인할 수 있습니다.
