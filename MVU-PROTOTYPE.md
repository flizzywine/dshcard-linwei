# 《同居女友（林微）· MVU》纯文字 MVU + 轻量程序控制插件说明

> 基于 `dsh-tavern` Phase 1 底座（`ctx.tavern.registerMvuController`、后台 `Code-only` 视图裁剪、`[mvu_code]` 前后台 0 Token 屏蔽与只读 UI、V3 卡片命名修复），将《同居女友（林微）》纯文字 MVU 原型升级为**带内嵌轻量程序控制插件的标准 `.dshcard` 卡包**。
> 全程保持**纯文字对话 + 轻量 `<mvu-status/>` 状态块**，彻底剥离原 `plugin/client.js` 全屏 UI 与独立 `gameMode`。

---

## 1. 交付产物与构建方式

- 轻量程序控制插件（纯逻辑、无前端 UI）：
  - [mvu-plugin/package.json](./mvu-plugin/package.json)
  - [mvu-plugin/index.mjs](./mvu-plugin/index.mjs)（通过 `ctx.tavern.registerMvuController` 注册 `linwei-mvu-controller`）
  - [mvu-plugin/controller.mjs](./mvu-plugin/controller.mjs)（同时作为运行期逻辑与 `[mvu_code]` 世界书条目的唯一真相源）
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

### 2.1 仅程序管理（`codeOnly`: `{ llm: false, code: true }`，共 16 项，后台 LLM 完全不可见）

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

## 3. 世界书结构与单一真相源

卡内世界书共 9 条，后台 `[mvu_update]` 提示词由原来的单条 **3185 chars** 拆分为 4 条精简规则共 **1119 chars（-64.9%）**；同时由 `build-mvu.mjs` 直接读取 `mvu-plugin/controller.mjs` 真实函数源码自动生成 3 条只读 `[mvu_code]` 条目（前后台全程 0 Token 屏蔽）：

1. `[initvar]同居女友初始变量`（初始变量与 `$meta.limits` / `$meta.classification`）
2. `01_[mvu_update] 时空与移动`（368 chars）
3. `02_[mvu_update] 关系与心境`（274 chars）
4. `03_[mvu_update] 阶段软任务`（243 chars）
5. `04_[mvu_update] 记忆与衣着约定`（234 chars）
6. `世界观与四阶段关系设定`（653 chars）
7. `01_[mvu_code] 时空推进与跨日级联`（自动提取 `advanceTimeAndDay`、`deriveTimeSpaceFields`）
8. `02_[mvu_code] 生理周期与每日作息`（自动提取 `advanceCycleAndDailyState`、`deriveCycleAndScheduleFields`）
9. `03_[mvu_code] 好感动态封顶与阶段晋升`（自动提取 `modulateAffectionProposal`、`evaluateStagePromotion`、`deriveRelationshipFields`）

---

## 4. 本地单测与本机 DSH Tavern 导入核验

1. **本地单测**：`node --test tests/mvu-controller.test.mjs` — **6/6 全部通过**，覆盖默认 `+2` 分钟推进与跨日 `24:00` 进位、生理周期 `(prev % 28) + 1` 取模与生理期过滤外出、`seededRandom` 确定性复现、好感 `×2` 关怀倍率与阶段上限动态封顶、硬任务置位与阶段晋升、共同管理覆写/自动清空、以及 4 条 `[mvu_update]` + 3 条 `[mvu_code]` 源码自动生成校验。
2. **本机 DSH Tavern 同步导入**：
   - 已清理旧原型卡 `cards/未命名人物卡.json`（避免 WebUI 重复）；
   - 已导入 `同居女友-林微-MVU.dshcard` 至 `cards/同居女友-林微-MVU.json`（展示名：`同居女友（林微）· MVU`）；
   - 已核验内嵌插件 `linwei-mvu-controller` 已自动安装、绑定到 `cards/同居女友-林微-MVU.json` 且处于 `enabled: true` 状态；
   - `dsh-tavern card show` / `card worldbook` 与 `exportCard` 核验 9 条世界书条目、2 条 `<mvu-status/>` 正则与 20 项 `mvuClassification` 声明均完整载入。
