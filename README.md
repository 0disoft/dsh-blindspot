# Blindspot · v1.21.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot automatically adds short coding reminders in DeepSeek Harness, regardless of your model or provider. It covers incomplete lookups, database transactions and late responses.

The `text` reminder checks character boundaries in search highlights and suffixes on length-limited names. For user-visible length limits, test joined emoji and Indic conjuncts such as `क्ष` (Unicode GB9c) with and without `Intl.Segmenter`. Use a grapheme polyfill when needed. The optional code point check cannot verify this.

From 1.12, the two-reminder and 256-character limits only affect the prompt. A relevant `text` check still runs when its reminder does not fit. Turning the rule off also disables the check.

For `text` tasks Blindspot automatically inspects JavaScript replies and approved whole-file JS writes without running code. `/blindspot status` shows the warning for this request. In `/blindspot results`, `polyfill` is `missing-fallback` for an apparent unguarded `new Intl.Segmenter()`, `unverified` for uncertainty or `null` for no finding. The check is limited to 65,536 UTF-16 units per input. Test with the API disabled to verify actual behavior.

For a direct alias such as `const C = Intl.Segmenter; new C()`, the warning points to the constructor call in the same scope. Guards, fallbacks and uncertain references remain unverified.

In 1.13, `polyfillReport.state` distinguishes `not-run` from `no-target`. Up to 32 entries in `details` record the reason, input source and 1-based block, line and column without source text. `omitted` counts additional entries. Parsing failures, unsupported TS/JSX, oversized input and possible external shims remain unverified.

Extended diagnostics check the final JS file after an approved single edit only when the tool succeeds and the hashes match. For approved three-file flows, `persist` models refusal, exceptions and retries without running project code or selecting a patch. Disable `extendedChecks` to keep the original checks only.

Turn on **Late replies** (off by default) with extended checks and the `stale` rule enabled. For related replies and approved JS writes or edits, Blindspot checks one synchronous job update against eight combinations of `open`, `worker` and `round`. A late update shows one synthetic input in the panel and `/blindspot results`. Unrecognized paths remain unverified. No code runs or changes.

Cost observations separate the official account and Command Code. Missing host, build, reasoning effort or token usage keeps the fixed policy. Offline routing does not measure code quality or token savings.

Open the Session panel to see fallback evidence and next steps without a command. If the host cannot identify the live session, use `/blindspot results`.

The panel stays empty when there are no findings or cost comparisons. If the request fails or takes more than five seconds, choose **Retry** to reload the current session’s diagnostics. This does not rerun the model.

`persist` checks that failed local writes leave no false success message or incorrect balance.

`batch` suggests batching repeated SQL or IndexedDB reads and checking results. It does not execute queries.

`parity` suggests sharing checks across preview and execution or quote and checkout. Recheck current data before writing.

Preview and CLI `--explain` show the same rule IDs, exclusion codes and guidance length (Unicode code points and UTF-8 bytes).

## Install

**npm · 1.11.2**  ·  **1.21.0 (.tgz)**  ·  **Automatic reminders and settings**

Check the current npm version with `npm view dsh-blindspot@latest version`. The pinned command below installs 1.11.2 without the new diagnostics. For 1.21.0 use the local archive until npm lists that version.

From 1.11.2, Blindspot checks the DSH APIs it needs at startup. Newer hosts can load it if those APIs remain compatible.

Replace `desktop` with your profile name and install [Blindspot from npm](https://www.npmjs.com/package/dsh-blindspot).

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

For offline installation, keep the archive in a stable folder and open PowerShell there. To build it from source, run `npm run release` in the repository and open `dist`.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.21.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

Restart DSH. Reminders are enabled automatically for all models. Open **Settings → Blindspot** to change the language, toggle automatic reminders or choose individual rules. Changes apply to the next request.

## Try it

```text
/blindspot lang en
/blindspot preview Save orders and payments together in two tables in PostgreSQL
```

Use `/blindspot off` to pause this session and `/blindspot auto` to return to profile settings. File verification and patch suggestions require separate approval. Switching models or providers clears file access. Automatic cost policy only · DeepSeek Flash 1214.

`/blindspot on` grants no access. Choose one mode below and check the exact path. Only for a trusted file whose limit counts Unicode code points, run the displayed `/blindspot approve <code>` within 60 seconds.

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify` checks DSH `write` and single-match `edit` on the approved file. `repair` also rechecks one proposed change in memory. Neither mode writes files or runs project code. View the last 32 checks with `/blindspot results` and the latest suggestion with `/blindspot patch`. `/blindspot off` clears access and history.

Verification starts with one active attempt. Use `/blindspot parallel 2` or `4` in each participating approval to allow independent file sets to overlap. The lowest active limit applies. Conflicting checks are held without delaying DSH writes. `/blindspot parallel 1` restores serial verification for this approval.

For a new approval, use `/blindspot on repair label.js --compare` to test up to two alternatives on the same input. Of the passing alternatives, `/blindspot patch` shows the one with the fewest inserted and deleted bytes. On a tie, inspect `/blindspot patch 1` and `/blindspot patch 2`. Omit the flag for the original single candidate.

Blindspot repeats the same checks twice on each snapshot. Only a pass followed by a failure counts as a regression. Existing, inconsistent or unclear failures get no patch. A confirmed new file can still receive a suggestion (`created`).

Return to single checks → `/blindspot attribution off` · ↩ `/blindspot attribution on`

Within one approval, Blindspot can reuse a successful check of identical file contents. It compares the first hit and every 32nd hit thereafter against a full check. Use `/blindspot reuse off` for full checks and `/blindspot reuse on` to resume.

The default `/blindspot trim observe` counts potential byte savings without changing reminders. With `/blindspot trim on`, after a successful check of an explicit `truncateLabel` task, later prompts can skip the Unicode slicing reminder for up to 60 seconds. Highlight and suffix checks stay visible. Use `/blindspot trim off` to restore full reminders. Results report UTF-8 bytes, not billed tokens.

Choose one relative `.js` or `.mjs` path up to 16 KiB (default `label.js`). Only a module consisting of the function below or its corrected form is recognized. The limit must be a nonnegative integer. Other implementations, shell edits and external changes have no verification guarantee.

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## Session rules

Prefix the old `exclude`, `include` and `reset` actions with `hint`. Rule switches control reminders and related diagnostics. Approved verification and patch previews run separately.

Use `/blindspot hint exclude atomic` to skip a duplicate rule, `/blindspot hint include atomic` to restore it, and `/blindspot hint reset` to clear all exclusions. Check `/blindspot status` for IDs. Turning the plugin off clears exclusions.

## Language

Choose a session language with `/blindspot lang en`. Use `auto` to return to the DSH preference, then the environment locale, with English as the fallback. The rules CLI accepts `--lang`.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang en --task "Save orders and payments together in two tables in PostgreSQL"
```

## Upgrade, roll back or remove

Keep the previous archive. Install the new file in the same profile, restart and check the version. To roll back, run the first two commands below and restart. The last command removes the plugin.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.20.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## Limits

Each request gets at most two reminders and 256 characters. Matching uses keywords and can miss context. The plugin makes no extra model calls and does not store raw requests. Reminders count toward model input. Avoid duplicating them in `AGENTS.md`. The effect on generated code has not yet been measured.

## `--bundle`

Approve three files in the same directory in UI, store, state order. Only the exact synchronous templates below are supported. The example needs a fix. The plugin checks rollback, retry and duplicate effects together and proposes one combined patch. It never applies it.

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

Recording is optional. Approve the same scope and options again after restart. Resume rechecks the files without replaying writes. Mixed or external changes are held. Turning recording off keeps existing entries. Resolve removes only the selected record. No source or deleted bytes can be restored.

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

A confirmed, repeatable new failure pauses only the affected transform version in this project. Checks and reminders continue. Use `/blindspot guard` to inspect and `/blindspot guard recheck <transform>` to request fresh approval after a clean replay. With `--journal`, stop markers persist across restarts. Monitoring errors switch repair to verification only.

## `/blindspot cost`

The session panel and `status` show fixed / trial tokens per verified success, valid pairs, follow-up requests for the current or last task and the decision reason. Omitted bytes and first-submission A/B/C experiments never qualify a session.

After approval, run `/blindspot cost start` before a task and `/blindspot cost finish` after its final turn. Include follow-up requests in the same task. View `/blindspot cost` for totals. To compare, use `cost fixed` then `cost trial` on identical inputs, finishing each separately. Three matched pairs, at least 15% fewer tokens per verified success, no critical regression and preserved completion are required for automatic selection. Missing usage keeps the fixed policy. No additional model requests are made.
