# 《同居女友（林微）· MVU》纯文字 MVU + 轻量程序控制插件说明

> 基于 `dsh-tavern` Phase 1 底座（`ctx.tavern.registerMvuController`、`ctx.tavern.registerWorldbookGate`、后台 `Code-only` 视图裁剪、`[mvu_code]` 前后台 0 Token 屏蔽与只读 UI、V3 卡片命名修复），将《同居女友（林微）》纯文字 MVU 原型升级为**带内嵌轻量程序控制与世界书动态开关门控插件的标准 `.dshcard` 卡包**。
> 全程保持**纯文字对话 + 轻量 `<mvu-status/>` 状态块**，彻底剥离原 `plugin/client.js` 全屏 UI 与独立 `gameMode`。

---

## 1. 交付产物与构建方式

- 轻量程序控制插件与状态栏：
  - [mvu-plugin/package.json](./mvu-plugin/package.json)
  - [mvu-plugin/index.mjs](./mvu-plugin/index.mjs)（通过 `ctx.tavern.registerMvuController` 与 `ctx.tavern.registerWorldbookGate` 注册 `linwei-mvu-controller`）
  - [mvu-plugin/controller.mjs](./mvu-plugin/controller.mjs)（同时作为运行期控制器、世界书动态门控 `resolveLinweiWorldbookGate` 与 `[mvu_code]` 世界书条目的唯一真相源）
- 卡片源码、世界书与零依赖 ZIP 打包器：
  - [mvu/card-source.mjs](./mvu/card-source.mjs)
  - [mvu-plugin/ui](./mvu-plugin/ui)
  - [mvu/zip-writer.mjs](./mvu/zip-writer.mjs)
- 一键打包脚本：[build-mvu.mjs](./build-mvu.mjs)
- 产出的带内嵌插件卡包：[同居女友-林微-MVU.dshcard](./同居女友-林微-MVU.dshcard)
- 本地单元测试：[tests/controller.test.mjs](./tests/controller.test.mjs)

一键构建与测试：

```sh
npm test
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
| 注入门控 | `/系统门控/应当注入地点` | 首轮、主角/林微地点变化或阶段晋升解锁新地点时置 `true`，其余轮次静默 |

### 2.2 共同管理（`coManaged`: `{ llm: true, code: true }`，共 4 项）

| 变量路径 | LLM 职责（剧情提议/覆写） | 程序职责（调制/默认推进） |
|---|---|---|
| `/关系/好感度` | 按本轮互动诚意提交 `-8 ~ +8` 增量提议 | `modulate` 执行生理期/经前敏感正向关怀 `×2` 倍率与当前阶段上限（`25/55/80/100`）动态封顶 |
| `/记忆与扩展/预留扩展/当前衣着简述` | 正文明确换装时覆写 | 跨日由 `ctx.seededRandom('daily-outfit')` 自动换装（生理期偏好保暖家居服） |

### 2.3 仅 LLM 管理（默认 `{ llm: true, code: false }`，共 9 项）

- `/时空/本轮经过分钟`、`/时空/主角位置`
- `/关系/林微心境`
- 3 项阶段软任务：`/关系/当前阶段任务/破冰谈心`、`/关系/当前阶段任务/真诚安抚烦恼`、`/关系/当前阶段任务/正式告白回应`
- `/记忆与扩展/最近事件`、`/记忆与扩展/关键记忆`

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
7. `04_[mvu_update] 记忆与衣着`（常驻 `enabled: true`）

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


### 3.4 日程与时空

MVU 只按正文估算耗时和位置。前台通过动态世界书读取时空，通过 linwei-scene 接收最近的一个场景机会或约定。阶段变化时重抽未发生的程序底稿，保留玩家约定、已经编辑的事项和历史。

每局由宿主绑定一个 calendar 成员，和酒馆后台分开。每轮 onTurnSettled 后，linwei-calendar 以 current-task 复用成员会话，仅用本轮任务上下文和独立系统提示读取玩家输入、前文和已完成正文，按需调用私有 calendar 工具。工具在内存副本查询、新增、修改、完成或取消事项。任务成功后校验正文版本并保存 appointments 输出。回退读取对应版本，旧快照中的有效约定保留，旧的未执行作息丢弃。后台失败时保留上次成功状态。

## 4. 验证与导入

运行 `npm test`，再运行 `npm run build`。用 `npm run hot-push` 热导入本机。新建测试对局，切换至第三个开场白（周五 11:35），核对独立请求、按轮产出和约定面板。
