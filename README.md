# Blindspot · v0.12.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot adds short coding reminders to DeepSeek Harness when a task calls for them. It helps DeepSeek 4.1 Flash 1214 distinguish a failed lookup from an empty result, keep related database writes together, and handle late responses.

The `text` reminder checks character boundaries in search highlights and suffixes on length-limited names.
`persist` checks that failed local writes leave no false success message or incorrect balance.

Preview and CLI `--explain` show the same rule IDs, exclusion codes and guidance length (Unicode code points and UTF-8 bytes).

## Install

Check `dsh --version` for `0.3.0-rc.4`. Keep the archive in a stable folder, open PowerShell there and replace `desktop` with your profile name. To build from source, run `npm run release` in the repository and open `dist`.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-0.12.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

Restart DSH and select `deepseek-account/deepseek-flash`. This alias was verified for build 1214. Blindspot cannot detect a future change behind the alias.

## Try it

```text
/blindspot lang en
/blindspot preview Save orders and payments together in two tables in PostgreSQL
```

The preview explains why `atomic` was selected. It leaves the plugin off. Run `/blindspot on` to enable it for this session. Use `/blindspot preview` to inspect the last selection and exclusions, `/blindspot status` to check versions, and `/blindspot off` to disable it.

## Session rules

Use `/blindspot exclude atomic` to skip a duplicate rule, `/blindspot include atomic` to restore it, and `/blindspot reset` to clear all exclusions. Check `/blindspot status` for IDs. Turning the plugin off clears exclusions.

## Language

Choose a session language with `/blindspot lang en`. Use `auto` to return to the DSH preference, then the environment locale, with English as the fallback. The rules CLI accepts `--lang`.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang en --task "Save orders and payments together in two tables in PostgreSQL"
```

## Upgrade, roll back or remove

Keep the previous archive. Install the new file in the same profile, restart and check the version. To roll back, run the first two commands below and restart. The last command removes the plugin.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-0.11.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## Limits

Each request gets at most two reminders and 256 characters. Matching uses keywords and can miss context. The plugin makes no extra model calls and does not store raw requests. Reminders count toward model input. Avoid duplicating them in `AGENTS.md`. The effect on generated code has not yet been measured.
