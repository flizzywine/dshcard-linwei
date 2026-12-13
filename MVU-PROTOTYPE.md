# 《同居女友（林微）· MVU》纯文字 MVU + 轻量程序控制插件说明

> 基于 `dsh-tavern` Phase 1 底座（`ctx.tavern.registerMvuController`、`ctx.tavern.registerWorldbookGate`、后台 `Code-only` 视图裁剪、`[mvu_code]` 前后台 0 Token 屏蔽与只读 UI、V3 卡片命名修复），将《同居女友（林微）》纯文字 MVU 原型升级为**带内嵌轻量程序控制与世界书动态开关门控插件的标准 `.dshcard` 卡包**。
> 全程保持**纯文字对话 + 轻量 `<mvu-status/>` 状态块**，彻底剥离原 `plugin/client.js` 全屏 UI 与独立 `gameMode`。

---

## 1. 交付产物与构建方式

- 轻量程序控制插件（纯逻辑、无前端 UI）：
  - [mvu-plugin/package.json](./mvu-plugin/package.json)
  - [mvu-plugin/index.mjs](./mvu-plugin/index.mjs)（通过 `ctx.tavern.registerMvuController` 与 `ctx.tavern.registerWorldbookGate` 注册 `linwei-mvu-controller`）
  - [mvu-plugin/controller.mjs](./mvu-plugin/controller.mjs)（同时作为运行期控制器、世界书动态门控 `resolveLinweiWorldbookGate` 与 `[mvu_code]` 世界书条目的唯一真相源）
- 卡片源码、世界书与零依赖 ZIP 打包器：
  - [mvu/card-source.mjs](./mvu/card-source.mjs)
  - [mvu/status-block.html](./mvu/status-block.html)
  - [mvu/zip-writer.mjs](./mvu/zip-writer.mjs)
- 一键打包脚本：[build-mvu.mjs](./build-mvu.mjs)
- 产出的带内嵌插件卡包：[同居女友-林微-MVU.dshcard](./同居女友-林微-MVU.dshcard)
- 本地单元测试：[tests/mvu-controller.test.mjs](./tests/mvu-controller.test.mjs)

一键构建与测试：

```sh
node --test tests/mvu-controller.test.mjs
node build-mvu.mjs
```

---

## 2. 双维度变量权属划分（LLM 管理 / 程序管理）

不再引入独立 `hybrid` 概念，仅保留 **LLM 管理（`llm`）** 与 **程序管理（`code`）** 两个正交维度；共同管理项在两边各自承担清晰职责：

### 2.1 仅程序管理（`codeOnly`: `{ llm: false, code: true }`，共 21 项，后台 LLM 完全不可见）

| 模块 | 变量路径（相对 `stat_data`） | 程序控制职责 |
|---|---|---|
| 时空 | `/时空/累计天数` | 跨过 `24:00` 自动进位 `+1` |
| 时空 | `/时空/当前时间` | 由 LLM 提交的 `/时空/本轮经过分钟` 驱动推进并自动 `24:00` 进位；常规对话未改时 `tick` 默认 `+2` 分钟 |
| 时空 | `/时空/星期` | 由 `累计天数` 查表派生（`周一`~`周日`） |
| 时空 | `/时空/时段` | 由 `当前时间` 区间映射派生（`深夜/上午/午后/傍晚/夜晚`） |
| 时空 | `/时空/是否同处一室` | 由双方位置与 `林微在场状态` 纯函数派生 |
| 日程 | `/日程/今日作息概要` | 跨日由 `ctx.seededRandom('daily-schedule')` 确定性生成，生理期自动过滤外出 |
| 日程 | `/日程/林微当前去向` | 由 `当前时间`、`今日作息概要`、`林微位置`、`陪伴延后说明` 派生 |
| 日程 | `/日程/林微在场状态` | 由位置与洗浴（`21:45-22:20`）/睡眠（`22:20-07:00`）时段派生 |
| 生理周期 | `/生理周期/周期天数` | 跨日按 `(prev % 28) + 1` 取模推进 |
| 生理周期 | `/生理周期/周期阶段` | 由 `周期天数` 派生（1~5 生理期 / 6~13 卵泡期 / 14~16 排卵期 / 17~24 黄体期 / 25~28 经前敏感） |
| 生理周期 | `/生理周期/体感状态` | 由 `周期阶段` 派生（平稳期统一为 `"平稳"`） |
| 关系 | `/关系/阶段索引` | 当前阶段全部硬任务 + 软任务达成时自动晋升（`1→2→3→4`） |
| 关系 | `/关系/关系阶段` | 由 `阶段索引` 查表派生（`陌生合租/渐渐熟络/心照不宣/正式恋爱`） |
| 关系 | `/关系/阶段好感上限` | 由 `阶段索引` 查表派生（`25 / 55 / 80 / 100`） |
| 关系任务 | `/关系/当前阶段任务/好感达标` | `好感度 >= 阶段好感上限` 自动派生（晋升后若低于新上限自动重置为 `false`） |
| 关系任务 | `/关系/当前阶段任务/咖啡馆偶遇或约会` | 两人在 `街角咖啡馆` 同处一室时自动置位 `true` |
| 注入门控 | `/系统门控/时空注入计数` | 控制前台时空切片注入次数（状态栏隐藏） |
| 注入门控 | `/系统门控/应当注入时空` | 跨日/跨时段/经过≥30分/位置或在场变化/满 5 轮防遗忘时置 `true`，其余短对话置 `false` |
| 注入门控 | `/系统门控/距上次时空注入轮数` | 静默轮次递增，触发时空注入后归零 |
| 注入门控 | `/系统门控/应当注入日程` | 首轮、跨日、日程段切换或陪伴延后说明变化时置 `true`，其余轮次静默 |
| 注入门控 | `/系统门控/应当注入地点` | 首轮、主角/林微地点变化或阶段晋升解锁新地点时置 `true`，其余轮次静默 |

### 2.2 共同管理（`coManaged`: `{ llm: true, code: true }`，共 4 项）

| 变量路径 | LLM 职责（剧情提议/覆写） | 程序职责（调制/默认推进） |
|---|---|---|
| `/关系/好感度` | 按本轮互动诚意提交 `-8 ~ +8` 增量提议 | `modulate` 执行生理期/经前敏感正向关怀 `×2` 倍率与当前阶段上限（`25/55/80/100`）动态封顶 |
| `/时空/林微位置` | 剧情邀约同行或留步陪伴时覆写 | 默认按 `当前时间` 与 `今日作息概要` 自动切换 |
| `/日程/陪伴延后说明` | 剧情决定延后陪伴时写入简短说明 | 跨日、洗浴/入睡时段或两人分开后自动清空为 `"无"` |
| `/记忆与扩展/预留扩展/当前衣着简述` | 正文明确换装时覆写 | 跨日由 `ctx.seededRandom('daily-outfit')` 自动换装（生理期偏好保暖家居服） |

### 2.3 仅 LLM 管理（默认 `{ llm: true, code: false }`，共 9 项）

- `/时空/本轮经过分钟`、`/时空/主角位置`
- `/关系/林微心境`
- 3 项阶段软任务：`/关系/当前阶段任务/破冰谈心`、`/关系/当前阶段任务/真诚安抚烦恼`、`/关系/当前阶段任务/正式告白回应`
- `/记忆与扩展/最近事件`、`/记忆与扩展/关键记忆`、`/记忆与扩展/预留扩展/待办约定`

---

## 3. 世界书结构（`registerWorldbookGate` 动态开关独立条目 + `[mvu_update]` + `[mvu_code]` 单一真相源）

卡内世界书共 **22 条**，所有带 `if/else` 条件分支的条目已全部拆分为干净的**纯中文独立条目（默认 `enabled: false`，零 EJS 条件套娃）**，由 `mvu-plugin/controller.mjs` 导出的 `resolveLinweiWorldbookGate({ stage, statData })` 通过 `ctx.tavern.registerWorldbookGate` 在前台（`foreground`）与后台结算（`settlement`）实时精准控制 `enabled` 开关；仅保留 **2 条** 需要实时数值插值的极简动态条目（无外层 `if` 门控）；**4 条**只读 `[mvu_code]` 条目由 `build-mvu.mjs` 自动提取真实插件源码生成（前后台 0 Token 屏蔽）：

### 3.1 初始变量（1 条）
1. `[initvar]同居女友初始变量`（初始变量与 `$meta.limits` / `$meta.classification`）

### 3.2 后台结算 `[mvu_update]`（6 条，全部纯中文零 EJS）
2. `01_[mvu_update] 时空与移动`（常驻 `enabled: true`）
3. `02_[mvu_update] 关系与心境`（常驻 `enabled: true`）
4. `03a_[mvu_update] 阶段1软任务·破冰谈心`（默认 `enabled: false`，仅 `settlement` 且阶段 1 未完成时开启）
5. `03b_[mvu_update] 阶段2软任务·真诚安抚烦恼`（默认 `enabled: false`，仅 `settlement` 且阶段 2 未完成时开启）
6. `03c_[mvu_update] 阶段3软任务·正式告白回应`（默认 `enabled: false`，仅 `settlement` 且阶段 3 未完成时开启；达成后或阶段 4 全部关闭 0 Token）
7. `04_[mvu_update] 记忆与衣着约定`（常驻 `enabled: true`）

### 3.3 前台纯中文门控独立条目（9 条，默认 `enabled: false`，零 EJS）
8. `[阶段1] 陌生合租边界`（仅 `阶段索引 === 1` 开启）
9. `[阶段2] 渐渐熟络边界`（仅 `阶段索引 === 2` 开启）
10. `[阶段3] 心照不宣边界`（仅 `阶段索引 === 3` 开启）
11. `[阶段4] 正式恋爱边界`（仅 `阶段索引 === 4` 开启）
12. `[生理] 生理期体感`（仅 `周期阶段 === '生理期'` 开启；平稳期两条全关 0 Token）
13. `[生理] 经前敏感体感`（仅 `周期阶段 === '经前敏感'` 开启）
14. `[地点] 公寓与基础城市场景`（公寓室内 + 街区商店 + 公司，受 `/系统门控/应当注入地点` 控制开关）
15. `[地点] 街角咖啡馆`（`应当注入地点` 为真且 `阶段索引 >= 2` 开启）
16. `[地点] 晚风游乐场`（`应当注入地点` 为真且 `阶段索引 >= 3` 开启）

### 3.4 前台极简插值条目（2 条，默认 `enabled: false`，去外层 `if`，由 gate 直接控制开关）
17. `[时空] 当前时空与在场`（受 `/系统门控/应当注入时空` 控制开关）
18. `[日程] 今日日程与去向`（受 `/系统门控/应当注入日程` 控制开关）

### 3.5 只读源码 `[mvu_code]`（4 条，前后台 0 Token 屏蔽）
19. `01_[mvu_code] 时空推进与跨日级联`（自动提取 `advanceTimeAndDay`、`deriveTimeSpaceFields`、`evaluateInjectionGates`）
20. `02_[mvu_code] 生理周期与每日作息`（自动提取 `advanceCycleAndDailyState`、`deriveCycleAndScheduleFields`）
21. `03_[mvu_code] 好感动态封顶与阶段晋升`（自动提取 `modulateAffectionProposal`、`evaluateStagePromotion`、`deriveRelationshipFields`）
22. `04_[mvu_code] 世界书动态开关门控`（自动提取 `resolveLinweiWorldbookGate`）

---

## 4. 本地单测与本机 DSH Tavern 导入核验

1. **本地单测**：`node --test tests/mvu-controller.test.mjs` — **11/11 全部通过**，覆盖时钟与跨日、生理周期取模与 `seededRandom`、好感倍率与阶段封顶、硬任务与阶段晋升、程序硬天数闸门、共同管理覆写/清空、`/系统门控/*` 多维门控放行与静默、旧局缺少 `系统门控` 安全兜底、22 条世界书结构与零 EJS 校验、`resolveLinweiWorldbookGate` 全阶段/全周期/全门控/软任务完成前后开关测试，以及剩余 2 条极简插值条目在 `dsh-tavern` 真实 `server-template-runtime` 下渲染零报错。
2. **本机 DSH Tavern 热覆盖导入**：
   - 已通过 `card-upload + previewCardUpload + importCardUpload` 将最新 `同居女友-林微-MVU.dshcard`（`0.3.0-mvu-worldbook-gate`）热覆盖导入至 `cards/同居女友-林微-MVU.json`（展示名：`同居女友（林微）· MVU`）；
   - 已核验内嵌插件 `linwei-mvu-controller` 已热重载（`reloaded: ["linwei-mvu-controller"]`，`restartRequired: []`）并保持 `enabled: true`，22 条世界书条目完整载入。
