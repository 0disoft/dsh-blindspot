# Blindspot · v1.21.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot 在 DeepSeek Harness 中根据任务自动添加编程提示，适用于所有模型和提供商。提示涵盖查询不完整、数据库事务和延迟响应。

`text` 提醒你检查搜索高亮的字符边界，以及限制名称长度时是否保留唯一后缀。 请在有和没有 `Intl.Segmenter` 的环境中测试组合表情符号和 `क्ष` 等印度文字辅音连写（Unicode GB9c）。必要时使用字素簇兼容实现。码点检查无法验证这些边界。

从 1.12 起，两条提示和 256 个字符的上限只影响模型提示。即使相关的 `text` 提示因超限而省略，仍会执行检查。关闭规则也会关闭检查。

启用 `text` 规则时，自动静态检查 JavaScript 回复和经批准的 JS 整文件写入，不执行代码。查看 `/blindspot status` 或 `/blindspot results` 中的 `polyfill`。`missing-fallback` 表示可能缺少备用实现，`unverified` 表示无法确认，`null` 表示无诊断。每次输入限 65,536 个 UTF-16 码元。请禁用 API 测试实际行为。

对于同一作用域内的直接别名（如 `const C = Intl.Segmenter; new C()`），警告指向构造函数调用。存在条件保护、回退实现或引用不明确时，结果仍为未验证。

从 1.13 起，`polyfillReport.state` 区分未运行（`not-run`）与无目标（`no-target`）。`details` 最多记录 32 条原因、输入来源及从 1 开始的代码块号、行号和列号，不保存原文。`omitted` 表示省略条数。解析失败、不支持的 TS/JSX、输入过长或可能存在外部补丁时均无法确认。

扩展诊断仅在已批准的单次编辑成功且哈希匹配时检查最终 JS 文件。对于已批准的三个文件，`persist` 模拟拒绝、异常与重试，不运行项目代码或选择补丁。关闭 `extendedChecks` 可仅保留原有检查。

在扩展检查中开启**迟到的响应**（默认关闭），并启用 `stale` 规则。针对相关回复和已获批准的 JS 写入或编辑，静态分析单个同步任务更新函数中 `open`、`worker` 和 `round` 的八种组合。若迟到的响应会更改任务，面板和 `/blindspot results` 会显示一个合成示例。无法解析的路径保留为未验证。

官方账户与 Command Code 的成本分开记录。主机、构建、推理强度或用量不明时保持固定策略。离线提示选择不能证明代码质量或令牌节省。

打开会话面板即可查看回退诊断依据和后续操作。若主机无法识别当前会话，请使用 `/blindspot results`。

没有诊断结果和成本比较时，面板保持空白。请求失败或超过 5 秒时，点击**重试**即可重新加载当前会话的诊断，不会再次调用模型。

`persist` 检查本地存储失败后是否仍显示成功或错误余额。

`batch` 提示合并 SQL 或 IndexedDB 的重复读取并核对结果，不执行查询。

`parity` 提醒预览与执行、报价与结算复用共同的判断逻辑，写入前按当前状态复核。

预览与 CLI `--explain` 显示相同的规则 ID、排除代码及指令长度（Unicode 码点与 UTF-8 字节）。

## 安装

**npm · 1.11.2**  ·  **1.21.0 (.tgz)**  ·  **自动提示和设置**

用 `npm view dsh-blindspot@latest version` 查询当前发布版本。下方命令固定安装不含新诊断功能的 1.11.2。在 npm 发布 1.21.0 前，请使用本地压缩包。

从 1.11.2 起，Blindspot 在启动时检查所需的 DSH API。只要这些 API 保持兼容，更新 DSH 后仍可继续使用。

将`desktop` 换成实际配置名称，然后[从 npm 安装 Blindspot](https://www.npmjs.com/package/dsh-blindspot)。

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

如需离线安装，请将安装包保存在固定目录，并在该目录打开 PowerShell。从源码构建时，在仓库中运行 `npm run release`，然后进入 `dist` 目录。

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.21.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

重启 DSH 后，所有模型都会自动启用提示。在**设置 → Blindspot** 中可切换自动提示、选择语言和单独启用各项规则。更改从下一次请求开始生效。

## 使用示例

```text
/blindspot lang zh-Hans
/blindspot preview 在 PostgreSQL 的两张表中同时保存订单和付款记录
```

使用 `/blindspot off` 暂停当前会话，使用 `/blindspot auto` 恢复配置。文件检查和补丁建议需要单独授权。切换模型或提供商会撤销文件授权。 仅限自动成本优化 · DeepSeek Flash 1214.

`/blindspot on` 不再授权。请选择以下一种模式并核对路径。仅当文件可信且按 Unicode 码点计数时，才在 60 秒内执行显示的 `/blindspot approve <代码>`。

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify` 检查已授权文件的 DSH `write` 与单次匹配的 `edit`。`repair` 还会在内存中复核一个修改建议。两者都不会写文件或执行项目代码。用 `/blindspot results` 查看最近 32 条记录，`/blindspot patch` 查看最新建议，`/blindspot off` 清除授权和记录。

默认同时验证一个任务。在每个参与的授权会话中使用 `/blindspot parallel 2` 或 `4` 可并行验证互不重叠的文件组。以当前最低上限为准。冲突时暂缓判定，不阻塞 DSH 写入。使用 `/blindspot parallel 1` 可恢复串行验证。

重新授权 `/blindspot on repair label.js --compare` 后，最多在同一原始内容上测试两个方案。`/blindspot patch` 显示通过检查且插入与删除字节总数最少的补丁。若并列，请分别查看 `/blindspot patch 1` 和 `/blindspot patch 2`。不加此选项时仅测试一个方案。

Blindspot 在变更前后各执行两次相同的检查。只有从通过变为失败才算回归。已有、原因不明或结果不稳定的失败不会得到补丁建议。确认新建的文件（`created`）仍可收到建议。

恢复单次检查 → `/blindspot attribution off` · ↩ `/blindspot attribution on`

仅在同一授权会话中复用内容完全相同且检查通过的结果。首次命中时执行完整检查进行比对，此后每隔 32 次命中再比对一次。使用 `/blindspot reuse off` 恢复完整检查，使用 `/blindspot reuse on` 重新启用复用。

默认模式 `/blindspot trim observe` 保留完整提示，仅统计可节省的字节。开启 `/blindspot trim on` 后，明确提到 `truncateLabel` 的任务通过检查后，后续提示最多 60 秒内仅省略 Unicode 截取提示，保留高亮和后缀提示。使用 `/blindspot trim off` 恢复完整提示。结果按 UTF-8 字节统计，未测量计费令牌。

仅支持一个不超过 16 KiB 的本地 `.js` 或 `.mjs` 相对路径，默认 `label.js`。模块只能包含下列函数或其修正形式，长度为非负整数。其他实现、Shell 及外部编辑不保证验证。

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## 会话规则

旧的 `exclude`、`include`、`reset` 前需加 `hint`。 关闭规则将停用相关提示和诊断。已批准的文件验证和补丁预览仍可使用。

用 `/blindspot hint exclude atomic` 排除重复规则，用 `/blindspot hint include atomic` 恢复。用 `/blindspot status` 查看 ID。执行 `/blindspot hint reset` 或关闭插件会清空排除列表。

## 语言

使用 `/blindspot lang zh-Hans` 设置当前会话的语言。选择 `auto` 时依次读取 DSH 偏好和环境变量，默认使用英语。规则命令行工具支持 `--lang`。

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang zh-Hans --task "在 PostgreSQL 的两张表中同时保存订单和付款记录"
```

## 升级、回退与卸载

保留旧版安装包，在同一配置中安装新版，重启后检查版本。要回退，请执行以下前两条命令并重启。最后一条命令用于卸载插件。

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.20.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## 限制

每次请求最多添加两条提示，共计不超过 256 个字符。关键词匹配可能误判上下文。插件不会额外调用模型，也不保存请求原文。提示会计入输入用量，请避免在 `AGENTS.md` 中重复添加。尚未测量对代码质量的影响。

## `--bundle`

按界面、存储、状态顺序授权同一目录下的三个文件。仅支持下方固定的同步模板。示例需要修复。统一检查回滚、重试及重复副作用，只提供组合补丁，不自动应用。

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

记录默认关闭。重启后请重新授权相同范围和选项。恢复时重新检查文件，不重复写入。部分应用或外部变更将暂缓判定。关闭记录后已有条目仍保留。resolve 只删除指定记录，无法恢复已删除的内容。

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

应用后可重复出现的严重回归仅暂停当前项目中的对应修复器版本，保留检查和提示。使用 `/blindspot guard` 查看，使用 `/blindspot guard recheck <transform>` 复查，通过后需要重新授权。启用 `--journal` 后暂停记录在重启后保留。监测出错时仅执行验证。

## `/blindspot cost`

会话面板和 `status` 显示 fixed / trial 每次验证成功的令牌数、有效配对、当前或上次任务的后续请求数和判定原因。省略的字节和首次提交 A/B/C 实验不参与自动选择。

授权后，在任务开始前运行 `/blindspot cost start`，最后一次回复后运行 `/blindspot cost finish`。重试计入同一任务。用 `/blindspot cost` 查看统计。在相同输入下依次执行 `cost fixed` 和 `cost trial`，分别结束。自动选择要求至少三对样本、每次验证成功的总令牌数减少至少 15%、完成率不下降且无严重回归。使用量缺失时保持固定策略。不额外调用模型。
