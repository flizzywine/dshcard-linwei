# 《同居女友（林微）》纯文字 MVU 原型实验与引擎缺口记录

> 方案 B 原型实验：不修改 `dsh-tavern` 引擎源码，先把《同居女友（林微）》改造成**纯文字 + 标准官方 MVU 人物卡**（剥离原 `plugin/client.js` 全屏 UI 与独立 `gameMode`），验证在当前传统 MVU 运行时下的可运行性，并用真实数据反向定位 `dsh-tavern` 接入「MVU 变量三类分级管理（纵向减量）」的引擎缺口。

---

## 1. 交付产物与构建方式

- 卡片源码与规则：[mvu/card-source.mjs](./mvu/card-source.mjs)
- 轻量纯文字状态块：[mvu/status-block.html](./mvu/status-block.html)
- 独立一键打包脚本：[build-mvu.mjs](./build-mvu.mjs)（零外部仓库路径依赖）
- 产出的标准 Chara Card V3 MVU 卡片：[同居女友-林微-MVU原型.json](./同居女友-林微-MVU原型.json)

一键重新生成：

```sh
node build-mvu.mjs
```

---

## 2. 首期核心闭环与完整变量三类归属对照表

首期聚焦最能暴露三类管理需求的核心闭环（**时空 + 日程 + 生理周期 + 好感与四阶段关系/任务 + 记忆与极简扩展位**），主动剥离复杂美术资产、定制全屏 UI，以及手机/购物/换装/复杂约定系统。

### 2.1 29 个叶变量清单与未来三类归属

| # | 变量路径（相对 `stat_data`） | 初值 | 未来三类归属 | 未来驱动方式 / 依赖说明 | 当前传统 MVU 处理方式 |
|---|---|---|---|---|---|
| 1 | `/时空/累计天数` | `1` | `Code-owned: stateful` | 跨过 `24:00` 自动 `+1`，触发 `onDayChange` | 依赖 `[mvu_update]` 提示后台 LLM 心算 |
| 2 | `/时空/星期` | `"周一"` | `Code-owned: derived` | 由 `累计天数` 查表派生 | 依赖后台 LLM 同步推进 |
| 3 | `/时空/当前时间` | `"12:00"` | `Hybrid: auto-default` | 纯对话默认步进，工具/剧情跳变覆写 | 后台 LLM 每轮手动算 `HH:MM` |
| 4 | `/时空/本轮经过分钟` | `0` | `LLM-owned` | 后台 LLM 根据正文语义估算，驱动 Stage 2 时钟推进 | 后台 LLM 写入（带 `0~720` clamp） |
| 5 | `/时空/时段` | `"午后"` | `Code-owned: derived` | 由 `当前时间` 区间映射派生 | 依赖后台 LLM 同步查表 |
| 6 | `/时空/主角位置` | `"客厅画架"` | `LLM-owned` | 正文语义移动（或未来 Fast Path 写入） | 后台 LLM 写入（带枚举校验） |
| 7 | `/时空/林微位置` | `"客厅画架"` | `Hybrid: auto-default` | 默认跟随作息表，邀约/延后陪伴时覆写 | 后台 LLM 同步判断并写入 |
| 8 | `/时空/是否同处一室` | `true` | `Code-owned: derived` | `主角位置 === 林微位置 && 林微在场状态 === '同处一室'` | 依赖后台 LLM 手动同步布尔值 |
| 9 | `/日程/今日作息概要` | 当日作息文本 | `Code-owned: stateful` | 跨日由 `seededRandom` 确定性生成（生理期过滤外出） | 依赖后台 LLM 跨日重编 |
| 10 | `/日程/林微当前去向` | `"在客厅画架旁赶插画商稿"` | `Code-owned: derived` | 由 `当前时间` + `今日作息概要` / `陪伴延后说明` 派生 | 依赖后台 LLM 对照作息表改写 |
| 11 | `/日程/林微在场状态` | `"同处一室"` | `Code-owned: derived` | 由位置与洗浴/睡眠时段派生 | 依赖后台 LLM 手动同步枚举 |
| 12 | `/日程/陪伴延后说明` | `"无"` | `Hybrid: auto-default` | 剧情决定延后陪伴时写入，到期/分开后程序清空 | 后台 LLM 手动写入与清空 |
| 13 | `/生理周期/周期天数` | `27` | `Code-owned: stateful` | 跨日 `(prev % 28) + 1` 自动推进 | 依赖后台 LLM 跨日手算取模 |
| 14 | `/生理周期/周期阶段` | `"经前敏感"` | `Code-owned: derived` | 由 `周期天数` 区间映射派生（5 阶段） | 依赖后台 LLM 查表同步 |
| 15 | `/生理周期/体感状态` | 经前敏感文案 | `Code-owned: derived` | 由 `周期阶段` 派生（平稳期 0 Token 静默） | 依赖后台 LLM 同步文案，且每轮暴露 |
| 16 | `/关系/好感度` | `15` | `Hybrid: propose-modulate` | LLM 提议 `-8~+8`，程序做生理期倍率与动态阶段封顶 | 仅静态 `0~100, maxStep:8`；阶段封顶靠提示词 |
| 17 | `/关系/阶段索引` | `1` | `Code-owned: stateful` | 当前阶段硬+软任务全完成时自动 `+1` | 依赖后台 LLM 检查并晋升 |
| 18 | `/关系/关系阶段` | `"陌生合租"` | `Code-owned: derived` | 由 `阶段索引` 查表派生（4 阶段） | 依赖后台 LLM 同步字符串 |
| 19 | `/关系/阶段好感上限` | `25` | `Code-owned: derived` | 由 `阶段索引` 派生（`25 / 55 / 80 / 100`） | 依赖后台 LLM 同步数值 |
| 20 | `/关系/林微心境` | `"礼貌克制"` | `LLM-owned` | 根据正文氛围更新 | 后台 LLM 写入（带枚举校验） |
| 21 | `/关系/当前阶段任务/好感达标` | `false` | `Code-owned: derived` | `好感度 >= 阶段好感上限` 自动派生 | 依赖后台 LLM 比较并置位/重置 |
| 22 | `/关系/当前阶段任务/破冰谈心` | `false` | `LLM-owned` | 阶段 1 软任务（语义判定） | 后台 LLM 写入 |
| 23 | `/关系/当前阶段任务/咖啡馆偶遇或约会` | `false` | `Code-owned: stateful` | 阶段 2 硬任务（两人在咖啡馆同处一室自动置位） | 依赖后台 LLM 记忆并置位 |
| 24 | `/关系/当前阶段任务/真诚安抚烦恼` | `false` | `LLM-owned` | 阶段 2 软任务（语义判定） | 后台 LLM 写入 |
| 25 | `/关系/当前阶段任务/正式告白回应` | `false` | `LLM-owned` | 阶段 3 软任务（语义判定） | 后台 LLM 写入 |
| 26 | `/记忆与扩展/最近事件` | 开局简述 | `LLM-owned` | 每轮概括最新进展 | 后台 LLM 写入 |
| 27 | `/记忆与扩展/关键记忆` | `[初见合租...]` | `LLM-owned` | 关键节点追加（最多 10 条） | 后台 LLM 写入 |
| 28 | `/记忆与扩展/预留扩展/当前衣着简述` | 开局穿搭 | `Hybrid: auto-default` | 跨日自动换装，对话主动穿脱时覆写 | 后台 LLM 仅在换装时修改 |
| 29 | `/记忆与扩展/预留扩展/待办约定` | `"无"` | `LLM-owned` | 预留扩展位（轻量文本约定） | 后台 LLM 写入与清空 |

> 注：容器 `/关系/当前阶段任务` 整体属于 `Hybrid: split`（对象内同时包含 `Code-owned` 硬任务与 `LLM-owned` 软任务）。

### 2.2 后台 LLM 视野纵向减量实测对比

直接基于本原型卡 `[initvar]` 与 `dsh-tavern` 的 `cardMvuLimits` / `describeMvuLimits` 测算：

| 指标 | 当前传统 MVU（全量暴露） | 接入三类分级裁剪后（剥离 `Code-owned`） | 缩减幅度 |
|---|---:|---:|---:|
| 后台可见叶变量数 | **29 个**（9 LLM + 5 Hybrid + 15 Code） | **14 个**（9 LLM + 5 Hybrid） | **-51.7%** |
| `currentVariables` 字符数 | 672 chars | 315 chars | **-53.1%** |
| `variableSchema` 字符数 | 1058 chars | 630 chars | **-40.5%** |
| `variable_limits` 条数 / 字符数 | 16 条 / 894 chars | 6 条 / 436 chars | **-51.2%** |
| 以上三项结构化负载合计 | **2624 chars** | **1381 chars** | **-47.4%** |
| `[mvu_update]` 规则文本 | 3185 chars（含大量派生公式与防越界说明） | 预计可精简 ~50% | **~-50%** |

（若后续补全手机、商店、背包、冷却日志、随机洗手间计时等完整系统，裁剪比例将进一步升至 70%+。）

---

## 3. 静态校验与实测验证结果

### 3.1 静态校验（`mvu-card-check.js` + `mvu-limits.js`）

直接调用 `/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/mvu-card-check.js` 与 `mvu-limits.js` 校验 `同居女友-林微-MVU原型.json`：

- `looksLikeMvuCard`: **`true`**
- `errors`: **`[]`（0 报错）**
- `warnings`: **`[]`（0 警告）**
- `limitsCount`: **`16`**（全部初值均满足 `$meta.limits` 边界与枚举要求；`$meta.classification` 元数据被现有运行时安全忽略，无任何兼容冲突）

### 3.2 写入门控实测（`mvu-write-gate.js`）

使用 `createMvuWriteGate({ limits })` 对原型卡做真实边界测试：

1. **静态 `maxStep` + `clamp` 生效**：`/stat_data/关系/好感度` 从 `15` 单轮跳到 `30`（`+15 > maxStep: 8`），`gate.prepare` 正确自动收回至 `23`（`clamped: 1`）。
2. **动态阶段封顶失效（已复现）**：当阶段 1 好感为 `23`、上限为 `25` 时，提交 `23 → 31`（`+8`），因满足静态 `max: 100` 与 `maxStep: 8`，`gate.check` 返回 `failures: []` 直接放行。
3. **派生字段脱节未拦截（已复现）**：提交 `关系阶段 = "正式恋爱"`（此时 `阶段索引` 仍为 `1`）与 `周期阶段 = "生理期"`（此时 `周期天数` 仍为 `27`），因均落在各自静态枚举内，`gate.check` 返回 `failures: []` 直接放行。

### 3.3 本地 `dsh-tavern` CLI 导入与游玩实测

1. **导入验证**：`dsh-tavern card import ./同居女友-林微-MVU原型.json --json` 成功导入（`imported: true`），验证完成后已清理临时测试副本。
2. **严格 MVU 模式实测（暴露核心 CLI 缺口）**：
   - 运行 `dsh-tavern play new --card "同居女友（林微）· MVU原型" --strict-mvu --json` 返回 `requiresBrowser: true, mvuSkipped: false`；
   - 紧接着执行 `dsh-tavern play send ... --wait-bg` 被拦截，返回：`此卡需要正式浏览器脚本运行时，当前纯 API 尚未提供；没有发送输入`。
   - 原因定位：即使本卡完全不含自定义 `tavern_helper.scripts`（为空数组），当前 `dsh-tavern` 的官方 MVU 运行时初始化与落盘仍绑定浏览器 MVU bundle，导致纯 API / `dsh-tavern play` CLI 无法在无头环境下跑通端到端 MVU 后台结算。
3. **前台对话与纯文字渲染实测（2 轮）**：
   - 在默认 `play new` 模式（`deepseek-official/deepseek-flash`, `reasoning: low`）下完成开局 + 2 轮对话（`turn 1→3`，`foregroundError: null`）；
   - 抓取 `play trace --scope fg --include-requests` 确认：
     - `leakedMvuStatusMarker: false`（`<mvu-status/>` 已被 `promptOnly` 正则干净剥离，未泄露进模型历史）；
     - `leakedStatusHtml: false`（状态块 HTML 未污染前台上下文）；
     - `hasLorebookPersona: true`（四阶段关系边界与人设世界书正常注入，林微回复的分寸感与轻小说日常文风高度还原原卡）。

---

## 4. 反向暴露出的 `dsh-tavern` 引擎缺口清单

结合本次原型制作、静态/门控测试与 CLI 试跑，整理出下一步改造 `dsh-tavern` 时最直接的 7 项引擎缺口（按优先级排序）：

1. **缺口 1：`Code-owned` 变量无法从后台 LLM 视野剥离（核心纵向减量缺口）**
   - 现象：本原型仅核心闭环就有 15/29（51.7%）的 `Code-owned` 变量，连同 10/16 条 `variable_limits` 与上千字派生规则，仍被迫全量塞进后台 LLM 提示词；后台 LLM 还要同时承担算时钟、跨日取模、查表派生与同步状态的多重负担。
   - 改造指向：在 `mvu-classification.js` + `mvu-background-settlement.js` + `mvu-limits.js` 落地后台视图裁剪与 `Code-owned` 越权写操作剥离。

2. **缺口 2：`$meta.limits` 仅支持静态物理边界，无法表达「动态阶段封顶」与倍率调制**
   - 现象：好感度上限随 `阶段索引` 动态变化（`25 / 55 / 80 / 100`），生理期递热茶需要 `×2` 倍率；当前只能写死 `max: 100, maxStep: 8`，阶段 1 出现 `23 → 31` 越顶时写门控完全无法拦截。
   - 改造指向：落地 `Hybrid(propose-modulate)` 管线（Stage 2 业务倍率与动态上限调制 → 叙事阻尼 → 静态 limits 钳制）。

3. **缺口 3：缺少跨字段派生重算与有状态跨日 Tick 流水线**
   - 现象：修改 `周期天数` 不会自动重算 `周期阶段`/`体感状态`；修改 `当前时间` 跨过 `24:00` 不会级联推进 `累计天数`、`星期`、`周期天数`、`今日作息概要`；修改 `好感度` 不会自动置位 `好感达标` 与推进 `阶段索引`。一旦 LLM 漏改任一派生项，状态快照就会内部矛盾且写门控无法察觉。
   - 改造指向：在 `mvu-settlement-engine.js` 落地 Stage 2（Stateful Tick + `onDayChange` 级联 + `seededRandom`）与 Stage 3（Pure Derived DAG 拓扑重算）。

4. **缺口 4：缺少 `Hybrid(split)` 容器防整对象覆写与 `Hybrid(auto-default)` 默认推进协议**
   - 现象：`/关系/当前阶段任务` 同时含程序硬任务与 LLM 软任务，当前无法阻止 LLM 整对象 `replace` 覆盖硬任务结果；`当前时间`、`林微位置` 也无法做到“常规对话默认程序推进，仅剧情跳变时 LLM 覆写”。
   - 改造指向：在 `mvu-write-gate.js` 接入 `split` 容器整对象替换拦截与 `auto-default` 合并语义。

5. **缺口 5：前台 `<variable_changes>` 缺少「冷派生静默 + 语义签名 Diff」机制**
   - 现象：在纯文字长对话中，`本轮经过分钟`/`当前时间` 每轮变动、`生理周期` 平稳期信息若直接进入前台目录或每轮变更提示，既浪费 token 又诱导前台在平稳期反复提生理周期；理想行为是平稳期 0 Token 静默，仅跨时段/跨天/换地点/进入生理期或经前敏感/阶段跃迁时浮出紧凑信号。
   - 改造指向：在 `session-variable-directory.js` 与 `foreground-variable-changes.js` 接入前台静默过滤与 Stage 3 边沿/签名跃迁信号（`<variable_signals>`）。

6. **缺口 6：纯 MVU 卡（无自定义浏览器脚本）仍被绑定浏览器运行时，无法通过 `dsh-tavern play` CLI 无头端到端回归测试**
   - 现象：本卡 `tavern_helper.scripts: []`，但 `--strict-mvu` 下仍触发 `requiresBrowser: true` 导致 `play send` 直接报错；而默认 `play new` 会强制 `disableMvu`，使得自动化 CLI 无法真正测到 `[initvar]` 初始化与后台 `mvu_submit_update` 结算！
   - 改造指向：为无自定义浏览器脚本的纯 MVU 卡提供 Node 原生 `[initvar]` 初始化与结算运行时，解除对浏览器沙箱的强依赖，使 `dsh-tavern play` 能直接做端到端 MVU 自动化回归。

7. **缺口 7：纯文字卡片导入路径命名小瑕疵**
   - 现象：标准 Chara Card V3 JSON（仅在 `data.name` 声明角色名、顶层无 V2 兼容 `name`）通过 `dsh-tavern card import` 导入时，文件名落盘为 `cards/未命名人物卡.json`（尽管卡片展示名正确读出 `data.name`）。
   - 改造指向：`card import` 生成默认文件名时应优先回退读取 `card.data.name`。
