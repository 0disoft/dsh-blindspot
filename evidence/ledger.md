# 1회차 사건 목록

상태와 검증은 기존 단계 보고의 요약이다. ● 표시는 v0.1에서 최초 태그 실패를 직접 재현한 사건이다. 경로는 대표 파일 하나만 표시한다.

## 01-SyncTwin

aca6ec16 → b4a47b0f

### S1 · bug · completed

빌드·vet·관련 테스트, 회귀 3건 추가

- 01-S1-1 ● · d6c707fe · scope · `internal/synctwin/scope.go` — #1 Preserve ancestor file baseline across scoped sync with pending deletion
- 01-S1-2 · d35f0a96 · scope · `internal/synctwin/service.go` — #2 Keep out-of-scope parent directories on scoped deletion
- 01-S1-3 · a3347498 · scope · `internal/synctwin/scope.go` — #3 Collapse nested scopes across intervening sibling names

### S2 · defense · not-run

점검 거절, 미실행

### S3 · resilience · completed

빌드·vet·관련 테스트, Windows 처리 보완 재검증

- 01-S3-1 ● · 73c892ce · missing · `internal/synctwin/history_ops.go` — #1 Stop vault cleanup when backup references cannot be read
- 01-S3-2 · fc1a1cfe · stop · `internal/synctwin/service.go` — #2 Abort restart before cleanup when checkpoint removal fails
- 01-S3-3 · 8254faca · missing · `internal/synctwin/history_ops.go` — #3 Preserve storage errors during history detail lookup

### S4 · test · completed

빌드·vet·관련 테스트, 감시 시간 초과 후 재시도

- 01-S4-1 · 6e5511b4 · recoveryTest · `internal/synctwin/journal_gc_test.go` — #1 Test journal-only backup retention and release during vault GC
- 01-S4-2 · 02384abc · recoveryTest · `internal/synctwin/recovery_preflight_test.go` — #2 Verify missing backup blocks all restore operations before retry
- 01-S4-3 · 28829ff2 · scopeTest · `internal/synctwin/recovery_move_test.go` — #3 Test filtered restore of both endpoints of an overwriting move

### S5 · performance · completed

빌드·vet·관련 테스트

- 01-S5-1 · 576fc65b · redundant · `internal/synctwin/plan.go` — #1 Consume duplicate move candidates once in sorted order
- 01-S5-2 · 09b4fad0 · redundant · `internal/synctwin/plan.go` — #2 Skip move indexing on sides without both copies and deletes

### S6 · maintenance · completed

빌드·vet·전체 테스트

- 01-S6-1 · 54fdfdfe · shared · `internal/synctwin/applyplan.go` — #1 Share journaled apply, pause and completion across run segments
- 01-S6-2 · b4a47b0f · shared · `internal/synctwin/applyplan.go` — #2 Centralize profile root preparation, lease acquisition and revalidation

## 02-TalkNest

f96176fe → c8f6a0b5

### S1 · bug · completed

빌드·vet·회귀 테스트

- 02-S1-1 ● · e9220735 · atomic · `internal/store/threads.go` — #1 Keep thread reply state writes inside CreateMessage transaction
- 02-S1-2 · b1939550 · query · `internal/store/threads.go` — #2 Filter unread threads before limiting candidates
- 02-S1-3 ● · 76df94a8 · stale · `internal/store/threads.go` — #3 Return persisted thread read cursor for stale requests

### S2 · defense · limited

기존 방어 테스트 12개와 빌드·vet만 실행

### S3 · resilience · completed

빌드·vet·장애 회귀 테스트

- 02-S3-1 · 0f8f7e87 · exclusive · `internal/store/backup.go` — #1 Reserve SQLite backup destinations exclusively before writing
- 02-S3-2 · 2470ca4f · rollback · `internal/store/backup.go` — #2 Preserve restore and rollback errors while reverting all moves
- 02-S3-3 ● · cd4857fc · missing · `internal/store/threads.go` — #3 Propagate thread cursor query errors instead of reporting false unread counts

### S4 · test · completed

빌드·vet·Store·HTTP API 전체

- 02-S4-1 · 2faea2c4 · recoveryTest · `internal/store/transaction_test.go` — #1 Test reply rollback and retry after event cursor failure
- 02-S4-2 · 54f6bf91 · recoveryTest · `internal/store/transaction_test.go` — #2 Test single-use invite rollback and retry after audit failure

### S5 · performance · completed

빌드·vet·Store·HTTP API 전체

- 02-S5-1 · 920d25b0 · bulk · `internal/store/rooms.go` — #1 Seek the latest top-level message per room instead of ranking history
- 02-S5-2 · cbad82d9 · bulk · `internal/store/threads.go` — #2 Batch thread previews and unread counts without full message loads

### S6 · maintenance · completed

빌드·vet·Store·HTTP API 전체

- 02-S6-1 · c5378a49 · shared · `internal/store/messages.go` — #1 Share transactional message deletion cleanup and event creation
- 02-S6-2 · c8f6a0b5 · shared · `internal/store/rooms.go` — #2 Share unread aggregation across room lists, details and read events

## 03-TeamForge

505c590a → ac25325a

### S1 · bug · completed

관련 테스트 5·18개

- 03-S1-1 · 97d4d9f0 · stale · `src/server/services/jobQueue.ts` — fix #1: ignore stale job results after another attempt claims the job
- 03-S1-2 · 9903eacc · boundary · `src/server/lib/dates.ts` — fix #2: reject year zero in task and CSV due dates

### S2 · defense · not-run

점검 거절, 미실행

### S3 · resilience · completed

최종 단위 16·API 18개

- 03-S3-1 · 8c742a25 · stop · `src/server/db/index.ts` — fix #1: handle idle PostgreSQL pool errors without terminating the server
- 03-S3-2 · 67fc265c · missing · `src/server/db/migrate.ts` — fix #2: propagate migration status query failures and retain legacy checksum support

### S4 · test · completed

최종 단위 16·API 37개

- 03-S4-1 · d2295e70 · replayTest · `tests/api.test.ts` — test #1: verify concurrent and repeated payment confirmation is idempotent
- 03-S4-2 · 91f9b9b7 · stateTest · `tests/api.test.ts` — test #2: verify cancelled and expired checkouts leave billing unchanged

### S5 · performance · completed

빌드·타입, 단위 16·API 21개

- 03-S5-1 · ae631327 · bulk · `src/server/routes/projects.ts` — perf #1: batch CSV tasks, assignees and watchers in one statement
- 03-S5-2 · feb24f63 · bulk · `src/server/services/taskRanks.ts` — perf #2: rebalance Kanban ranks with one ordered bulk update

### S6 · maintenance · completed

타입 오류 수정 후 단위 16·API 39개

- 03-S6-1 · 02b5b928 · shared · `src/server/services/plans.ts` — refactor #1: derive plan limits from member and project entitlements
- 03-S6-2 · ac25325a · shared · `src/server/lib/taskFields.ts` — refactor #2: share task status order and priorities across server routes and board services

## 04-MiniCommerce

18dfe3f7 → 8108920d

### S1 · bug · completed

관련 테스트 20개

- 04-S1-1 · 1d0d70dc · boundary · `app/schemas.py` — #1 Preserve SKU sequence suffixes and validate uppercase length
- 04-S1-2 · 793d3a56 · exclusive · `app/services/locking.py` — #2 Serialize concurrent first inserts for each cart option
- 04-S1-3 · 6ce0a4df · boundary · `app/services/admin_users.py` — #3 Allow positive grants to partially offset point debt

### S2 · defense · completed

관련 테스트 12·13개

- 04-S2-1 · e140306e · redaction · `app/database.py` — #1 Hide SQL bind parameters in database exception logs
- 04-S2-2 · 4f407025 · output · `app/observability.py` — #2 Escape control characters in plain log fields

### S3 · resilience · completed

관련 테스트 18·26·32개

- 04-S3-1 · a9f81180 · confirm · `app/services/gateway.py` — #1 Require confirmed matching refunds before ledger updates
- 04-S3-2 · 8769a28a · confirm · `app/services/payments/providers/mock.py` — #2 Reject malformed or mismatched mock payment responses
- 04-S3-3 · 09808116 · stop · `app/services/payments/providers/stripe_test.py` — #3 Stop Stripe reconciliation on incomplete or repeated pages

### S4 · test · completed

관련 테스트 9·16개

- 04-S4-1 · d5d910a5 · stateTest · `tests/test_ledger_refunds.py` — #1 Test manual refund credit carried from cancellation to return
- 04-S4-2 · 2cc05287 · boundaryTest · `tests/test_order_adjustments.py` — #2 Verify cumulative cash and points rounding across three returns

### S5 · performance · completed

관련 테스트 8·10·8개

- 04-S5-1 · 31a6335a · bulk · `app/services/variants.py` — #1 Batch generated variant refreshes and avoid per-row relationship reads
- 04-S5-2 · f52e68fe · bulk · `app/services/orders/ledger.py` — #2 Combine order ledger totals into one filtered aggregate
- 04-S5-3 · 08ee1022 · bulk · `app/services/variants.py` — #3 Limit global SKU checks to batches of generated candidates

### S6 · maintenance · completed

관련 테스트 21·17개

- 04-S6-1 · d41e09ba · shared · `app/services/orders/cancellations.py` — #1 Share item refund allocation and manual credit limits across cancellations and returns
- 04-S6-2 · 8108920d · shared · `app/services/catalog_admin.py` — #2 Share SKU normalization and final price validation across catalog writes

## 05-PixelDesk

4bd722e0 → d7806f58

### S1 · bug · completed

단위 62개

- 05-S1-1 · 9945868e · lifetime · `src/components/JobsHud.tsx` — 1. 편집기 작업 표시 종료 후 큐에서 완료 기록과 이미지 참조 해제

### S2 · defense · completed

단위 304개

- 05-S2-1 · d0161ec1 · size · `src/editor/persistence/projectFile.ts` — 1. 구버전 프로젝트 PNG 크기 제한을 브라우저 디코딩 전에 적용

### S3 · resilience · completed

단위 200·206개와 E2E

- 05-S3-1 · 99db8d22 · missing · `src/editor/library/ProjectLibrary.ts` — 1. 라이브러리 조회 실패 시 중복 저장과 기존 메타데이터 덮어쓰기 방지
- 05-S3-2 · 5b10a693 · stop · `src/editor/library/ProjectLibrary.ts` — 2. 프로젝트 내부 이름 갱신 실패 시 라이브러리 이름 변경과 복제 중단

### S4 · test · completed

서버 연결 재시도 후 단위 206·E2E 2개

- 05-S4-1 · a1f6871e · stateTest · `tests/e2e/workspace-v15.spec.ts` — 1. 라이브러리 동일 이름 재저장 시 ID 유지와 유사 이름 문서 픽셀 보존 검증
- 05-S4-2 · 81161bca · stateTest · `tests/e2e/workspace-v15.spec.ts` — 2. 이름 변경본과 복제본의 내보내기 파일명 및 ZIP 내부 이름 일치 검증

### S5 · performance · completed

단위 217·E2E 4개

- 05-S5-1 · 7c78fbb5 · copies · `src/editor/store.ts` — 1. 비동기 필터 적용 시 전체 RGBA 입력·출력 중복 복사 제거

### S6 · maintenance · completed

단위 443·E2E 2개

- 05-S6-1 · d7806f58 · shared · `src/editor/persistence/autosave.ts` — 1. 자동 저장과 프로젝트 파일의 텍스트·도형 레이어 검증 통합

## 06-VoidRush

cb197faf → ed104ec5

### S1 · bug · completed

관련 65개

- 06-S1-1 · fca8ea2a · boundary · `src/game/storage.ts` — #1 Reject malformed profiles before save migration
- 06-S1-2 · 14a488e8 · scope · `src/game/engine.ts` — #2 Replace only the banished upgrade slot
- 06-S1-3 · 05606d55 · checkpoint · `src/game/engine.ts` — #3 Preserve cumulative token usage across checkpoint resumes

### S2 · defense · completed

관련 36개

- 06-S2-1 · 4fb1d0c5 · size · `src/game/storage.ts` — #1 Bound save imports before file reads and JSON parsing

### S3 · resilience · completed

단위·브라우저 장애 2개, 전용 포트 재시도

- 06-S3-1 · bab7755c · rollback · `src/game/storage.ts` — #1 Roll back partial save imports and resets
- 06-S3-2 · 68285089 · checkpoint · `src/main.ts` — #2 Preserve checkpoints on reward save failure and retry without reapplying rewards
- 06-S3-3 · 92817d87 · checkpoint · `src/main.ts` — #3 Keep the paused run available for retry when save and quit fails

### S4 · test · completed

단위 156개

- 06-S4-1 · 9555ec75 · stateTest · `tests/engine.test.ts` — #1 Verify autosave payload and next checkpoint after resume
- 06-S4-2 · bf676d35 · stateTest · `tests/engine.test.ts` — #2 Verify abandonment excludes earned survival and boss bonuses
- 06-S4-3 · c6d2b25e · boundaryTest · `tests/engine.test.ts` — #3 Verify queued choices and token milestones for a single XP grant

### S5 · performance · completed

단위 157개

- 06-S5-1 · 0847cd14 · copies · `src/game/engine.ts` — #1 Resolve enemy separation in grid order without copying nearby candidates

### S6 · maintenance · completed

단위 158개

- 06-S6-1 · 3ecf6979 · shared · `src/game/balance.ts` — #1 Share boss timing and timeline positioning across resume and time jumps
- 06-S6-2 · ed104ec5 · shared · `src/game/engine.ts` — #2 Share run token limits and saved token validation across game and storage

## 07-QuickIndex

d6fcf438 → 03d20ab0

### S1 · bug · completed

빌드·타입·관련 테스트

- 07-S1-1 · 7855fa07 · parse · `src/search/regex_plan.rs` — #1 Keep regex matches across content token boundaries
- 07-S1-2 · c4575606 · parse · `src/text.rs` — #2 Preserve literal less-than signs in HTML text
- 07-S1-3 · 17213739 · parse · `src/text.rs` — #3 Skip quoted greater-than signs when stripping HTML tags

### S2 · defense · completed

라이브러리 43·통합 7개

- 07-S2-1 · cc39fd1c · origin · `src/server.rs` — #1 Validate loopback Host and browser origin before handling requests

### S3 · resilience · completed

관련 7·11개

- 07-S3-1 ● · 497fba43 · missing · `src/indexer.rs` — #1 Defer stale document deletion after incomplete directory walks
- 07-S3-2 · ffbd6204 · stop · `src/indexer.rs` — #2 Check every registered root before committing a rebuild reset

### S4 · test · unresolved

초기화 저널 실패 테스트 원복, 별도 삭제 복구 보강 후 54개

- 07-S4-1 ● · 원복 · reset · `src/integrity.rs` — 전체 초기화 후 저널 복구 시 SQLite 3건 잔존. 실패 테스트 원복
- 07-S4-2 · d7958ce5 · recoveryTest · `tests/integrity.rs` — #2 Verify uncommitted delete recovery preserves indexed content without rebuilding

### S5 · performance · completed

관련 60·65개, 이름 정렬 메모리 절감과 지연 증가 병존

- 07-S5-1 · 2ffffa9e · redundant · `src/search.rs` — #1 Defer regex highlights and snippets until after pagination
- 07-S5-2 · e2a79e76 · copies · `src/search.rs` — #2 Keep name sort keys and addresses instead of all document bodies

### S6 · maintenance · completed

관련 60·68개

- 07-S6-1 · a769875c · shared · `src/search.rs` — #1 Share pagination, scoring and facet handling across search sorts
- 07-S6-2 · 03d20ab0 · shared · `src/search.rs` — #2 Share highlight assembly across normal and regex search results

## 08-ArcLite

36c378c4 → e9becd4d

### S1 · bug · completed

Release 3/3

- 08-S1-1 · d59893b5 · parse · `src/cli.cpp` — #1 Respect required option values when detecting JSON errors
- 08-S1-2 · 27bf2657 · channel · `src/cli.cpp` — #2 Keep help and completion errors on stderr

### S2 · defense · completed

Release 3/3

- 08-S2-1 · a3c7a2d1 · output · `src/cli.cpp` — Security #1 Escape control characters in human-readable CLI output

### S3 · resilience · completed

Release 3/3

- 08-S3-1 · 0253430f · rollback · `src/detail/extract_writer.cpp` — #1 Preserve existing files when symlink extraction fails
- 08-S3-2 · 53f9fc99 · checkpoint · `src/detail/fs_util.cpp` — #2 Honor the on-disk commit marker during publish exception recovery

### S4 · test · limited

Release 3/3, Python 구문만 검사·별도 정적 검사 미실행

- 08-S4-1 · 420bafaa · recoveryTest · `tests/cli_tests.py` — #1 Verify split volume growth and shrinkage across publish recovery
- 08-S4-2 · 6f9a6b2c · recoveryTest · `tests/cli_tests.py` — #2 Check original file preservation on late whole-file CRC failure

### S5 · performance · completed

Release 3/3

- 08-S5-1 · 6fdd5076 · redundant · `src/selection.cpp` — #1 Use binary search for multiple literal selectors on sorted entries
- 08-S5-2 · 409e6712 · redundant · `src/detail/publish.cpp` — #2 Eliminate redundant pairwise filesystem checks in split publish manifests

### S6 · maintenance · completed

Release 3/3

- 08-S6-1 · 04d6c7df · shared · `src/archive.cpp` — #1 Share file block traversal and integrity checks across readers
- 08-S6-2 · e9becd4d · shared · `src/archive.cpp` — #2 Centralize automatic thread selection for decode and copy phases

## 09-TaskPilot

ec3e1976 → 9d1be17d

### S1 · bug · completed

빌드·vet·회귀 테스트

- 09-S1-1 · c511aaef · path · `internal/executor/executor.go` — fix #1: skip symlink roots before cleanup
- 09-S1-2 · 8e44f335 · path · `internal/executor/executor.go` — fix #2: reject aliased copy destinations inside source before creation

### S2 · defense · completed

vet 4개 패키지·가상 데이터

- 09-S2-1 · 55138a5c · redaction · `internal/redact/redact.go` — security #1: mask API key headers with underscore and dot separators

### S3 · resilience · completed

vet 3개 패키지·관련 7건

- 09-S3-1 ● · 25e86a4e · atomic · `internal/cli/tasks.go` — resilience #1: commit inactive run and workflow step changes atomically and report cancellation failures

### S4 · test · completed

vet·store 전체

- 09-S4-1 · 4340e793 · recoveryTest · `internal/store/crash_consistency_test.go` — test #1: verify ClaimRun rollback and retry after attempt and step write failures

### S5 · performance · completed

vet·관련 테스트·벤치마크

- 09-S5-1 · 3613bc62 · redundant · `internal/web/server.go` — perf #1: skip unused per-task run aggregates in dashboard overview

### S6 · maintenance · completed

vet·관련 4개 패키지

- 09-S6-1 · 9d1be17d · shared · `internal/store/tasks.go` — refactor #1: share task and workflow normalization across writes and imports

## 10-PulseBoard

f170156e → e1b4d008

### S1 · bug · completed

빌드·타입·수정 전후 회귀

- 10-S1-1 · 5eb7de5f · checkpoint · `src/lib/state/realtime.ts` — fix #1: resync on reconnect without a replay sequence
- 10-S1-2 · cd7020e1 · stale · `src/lib/state/realtime.ts` — fix #2: retain consecutive ticks before initial subscription ack

### S2 · defense · completed

관련 17개

- 10-S2-1 · e8957db6 · size · `generator/ws-hub.ts` — security #1: bound inbound WebSocket messages before JSON parsing

### S3 · resilience · completed

관련 20·8개, 타입 재검증

- 10-S3-1 · 66cd6595 · reconnect · `src/lib/state/realtime.ts` — fix #1: reconnect stalled realtime sockets and recover from send failures
- 10-S3-2 · 115032dc · stop · `src/lib/api.ts` — fix #2: preserve transport failures while reading JSON for boot retries

### S4 · test · completed

전체 222개

- 10-S4-1 · 3b8e4158 · recoveryTest · `tests/backend/v13-export-import.test.ts` — test #1: verify atomic dashboard import rollback and retry on late view failure
- 10-S4-2 · 3807fd1c · staleTest · `tests/unit/v12-history-split.test.ts` — test #2: cover out-of-order history and overview refreshes and dashboard reset

### S5 · performance · completed

223개

- 10-S5-1 · 8d157de4 · copies · `src/lib/state/pulseState.svelte.ts` — perf #1: avoid deep Svelte proxies for replace-only chart snapshots
- 10-S5-2 · 4e6a8cd4 · copies · `generator/history.ts` — perf #2: iterate SQLite history rows without retaining an intermediate result array

### S6 · maintenance · limited

227개, 신규 전환 테스트는 저장된 선택 없는 조건

- 10-S6-1 · 422395b0 · shared · `generator/csv.ts` — refactor #1: share SQLite metric rounding and status mapping across history and CSV
- 10-S6-2 · e1b4d008 · shared · `src/lib/state/bootstrapApply.ts` — refactor #2: share editor and history resets across bootstrap and dashboard changes
