import { readFileSync } from 'node:fs'
import {
  LINWEI_MVU_CLASSIFICATION,
  advanceTimeAndDay,
  deriveTimeSpaceFields,
  evaluateInjectionGates,
  advanceCycleAndDailyState,
  deriveCycleAndScheduleFields,
  modulateAffectionProposal,
  evaluateStagePromotion,
  deriveRelationshipFields,
} from '../mvu-plugin/controller.mjs'

export const cardName = '同居女友（林微）· MVU'

const SCENE_VALUES = [
  '客厅沙发',
  '客厅画架',
  '开放厨房',
  '我的卧室',
  '林微卧室',
  '洗手间',
  '浴室',
  '街角咖啡馆',
  '街区商店',
  '公司',
  '晚风游乐场',
  '外出',
]

export const initialVariables = {
  时空: {
    累计天数: 1,
    星期: '周一',
    当前时间: '12:00',
    本轮经过分钟: 0,
    时段: '午后',
    主角位置: '客厅画架',
    林微位置: '客厅画架',
    是否同处一室: true,
    $meta: {
      limits: {
        累计天数: { min: 1, integer: true },
        星期: { values: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] },
        本轮经过分钟: { min: 0, max: 720, integer: true, clamp: true },
        时段: { values: ['深夜', '上午', '午后', '傍晚', '夜晚'] },
        主角位置: { values: SCENE_VALUES },
        林微位置: { values: SCENE_VALUES },
        是否同处一室: { values: [true, false] },
      },
      classification: {
        累计天数: { llm: false, code: true, kind: 'stateful' },
        星期: { llm: false, code: true, kind: 'derived' },
        当前时间: { llm: false, code: true, kind: 'stateful' },
        本轮经过分钟: { llm: true, code: false },
        时段: { llm: false, code: true, kind: 'derived' },
        主角位置: { llm: true, code: false },
        林微位置: { llm: true, code: true, hint: '默认跟随作息表，仅在剧情邀约或留步陪伴时覆写' },
        是否同处一室: { llm: false, code: true, kind: 'derived' },
      },
    },
  },
  日程: {
    今日作息概要:
      '07:00-09:30 开放厨房煮早茶吃早餐；09:30-13:30 客厅画架赶插画商稿；13:30-17:30 街角咖啡馆靠窗写生；17:30-20:00 开放厨房准备晚饭；20:00-21:45 客厅沙发放松聊天；21:45-22:20 浴室洗热水澡；22:20后 林微卧室休息',
    林微当前去向: '在客厅画架旁赶插画商稿',
    林微在场状态: '同处一室',
    陪伴延后说明: '无',
    $meta: {
      limits: {
        林微在场状态: { values: ['同处一室', '各自独处', '洗浴中', '已入睡'] },
      },
      classification: {
        今日作息概要: { llm: false, code: true, kind: 'stateful' },
        林微当前去向: { llm: false, code: true, kind: 'derived' },
        林微在场状态: { llm: false, code: true, kind: 'derived' },
        陪伴延后说明: { llm: true, code: true, hint: '剧情决定延后陪伴时写入，到期或分开后由程序清空' },
      },
    },
  },
  生理周期: {
    周期天数: 27,
    周期阶段: '经前敏感',
    体感状态: '情绪略微脆弱，更需要温柔倾听',
    $meta: {
      limits: {
        周期天数: { min: 1, max: 28, integer: true },
        周期阶段: { values: ['生理期', '卵泡期', '排卵期', '黄体期', '经前敏感'] },
      },
      classification: {
        周期天数: { llm: false, code: true, kind: 'stateful' },
        周期阶段: { llm: false, code: true, kind: 'derived' },
        体感状态: { llm: false, code: true, kind: 'derived' },
      },
    },
  },
  关系: {
    好感度: 15,
    阶段索引: 1,
    关系阶段: '陌生合租',
    阶段好感上限: 25,
    林微心境: '礼貌克制',
    当前阶段任务: {
      好感达标: false,
      破冰谈心: false,
      咖啡馆偶遇或约会: false,
      真诚安抚烦恼: false,
      正式告白回应: false,
      $meta: {
        limits: {
          '*': { values: [true, false] },
        },
        classification: {
          好感达标: { llm: false, code: true, kind: 'derived' },
          破冰谈心: { llm: true, code: false },
          咖啡馆偶遇或约会: { llm: false, code: true, kind: 'stateful' },
          真诚安抚烦恼: { llm: true, code: false },
          正式告白回应: { llm: true, code: false },
        },
      },
    },
    $meta: {
      limits: {
        好感度: { min: 0, max: 100, integer: true, maxStep: 16, clamp: true },
        阶段索引: { min: 1, max: 4, integer: true },
        关系阶段: { values: ['陌生合租', '渐渐熟络', '心照不宣', '正式恋爱'] },
        阶段好感上限: { values: [25, 55, 80, 100] },
        林微心境: {
          values: ['礼貌克制', '放松温和', '微红脸颊', '眉眼弯弯', '依恋亲昵', '略显无奈', '疲惫敏感'],
        },
      },
      classification: {
        好感度: { llm: true, code: true, hint: '按正文提交变化提议（-8~+8），生理期倍率与阶段封顶由程序处理' },
        阶段索引: { llm: false, code: true, kind: 'stateful' },
        关系阶段: { llm: false, code: true, kind: 'derived' },
        阶段好感上限: { llm: false, code: true, kind: 'derived' },
        林微心境: { llm: true, code: false },
      },
    },
  },
  记忆与扩展: {
    最近事件: '第1天正午刚搬进合租公寓，林微正在客厅画架旁收拢画笔，两人初见还有些拘谨。',
    关键记忆: ['初见合租：第1天12:00在客厅画架旁初次对作息'],
    预留扩展: {
      当前衣着简述: '奶白针织开衫 · 纯白短袖T恤 · 白色中筒棉袜',
      待办约定: '无',
      $meta: {
        classification: {
          当前衣着简述: { llm: true, code: true, hint: '跨日自动换装，仅剧情主动换衣时覆写' },
          待办约定: { llm: true, code: false },
        },
      },
    },
    $meta: {
      classification: {
        最近事件: { llm: true, code: false },
        关键记忆: { llm: true, code: false },
      },
    },
  },
  系统门控: {
    时空注入计数: 1,
    应当注入时空: true,
    距上次时空注入轮数: 0,
    应当注入日程: true,
    应当注入地点: true,
    $meta: {
      limits: {
        时空注入计数: { min: 0, integer: true },
        应当注入时空: { values: [true, false] },
        距上次时空注入轮数: { min: 0, integer: true },
        应当注入日程: { values: [true, false] },
        应当注入地点: { values: [true, false] },
      },
      classification: {
        时空注入计数: { llm: false, code: true, kind: 'stateful' },
        应当注入时空: { llm: false, code: true, kind: 'stateful' },
        距上次时空注入轮数: { llm: false, code: true, kind: 'stateful' },
        应当注入日程: { llm: false, code: true, kind: 'stateful' },
        应当注入地点: { llm: false, code: true, kind: 'stateful' },
      },
    },
  },
}

// 拆分后的 4 条精简 [mvu_update] 规则（已彻底删除所有由程序接管的公式与心算说明）
export const mvuUpdateEntries = [
  {
    id: 1,
    comment: '01_[mvu_update] 时空与移动',
    insertion_order: 101,
    content: [
      '只依据本轮已经发生的正文事实，通过后台工具 mvu_submit_update 提交变化的字段（无变化则提交空 operations）。',
      '',
      '1. /时空/本轮经过分钟（整数 0~720）：按正文实际流逝估算。简短对话可不提交（程序默认推进 +2 分钟）；泡茶/做饭/逛街/写生等按常识填 15~60；明确睡觉或长时间跳变按正文估算。',
      '2. /时空/主角位置：仅当陈言在正文中明确移动到新地点时更新，须取限定场景名之一。',
      '3. /时空/林微位置（共同管理）：平时无需提交，程序会按今日作息自动切换；仅当剧情中林微因陈言邀约同行、或主动留步陪伴而偏离原定作息时才覆写。',
      '4. /日程/陪伴延后说明（共同管理）：仅当林微明确为了陪陈言而推迟原定作息时写入简短说明（如"推迟去咖啡馆，先在客厅喝茶"）；到期或分开后由程序自动清空，无需手动维护。',
    ].join('\n'),
  },
  {
    id: 2,
    comment: '02_[mvu_update] 关系与心境',
    insertion_order: 102,
    content: [
      '1. /关系/好感度（共同管理，建议使用 op="delta"）：仅按本轮互动诚意提交剧情提议增量，单轮范围 -8 ~ +8。',
      '   - 礼貌寒暄 / 日常搭话：+1 ~ +3',
      '   - 真诚走心交流 / 贴心照顾：+4 ~ +6（极佳温情时刻可至 +8）',
      '   - 冒犯 / 越界 / 冷漠敷衍：-2 ~ -8',
      '   - 无需自行计算阶段好感上限或生理期加倍，程序会自动执行倍率调制与动态封顶。',
      '2. /关系/林微心境：按本轮正文氛围取限定枚举之一（礼貌克制 / 放松温和 / 微红脸颊 / 眉眼弯弯 / 依恋亲昵 / 略显无奈 / 疲惫敏感）。',
    ].join('\n'),
  },
  {
    id: 3,
    comment: '03_[mvu_update] 阶段软任务',
    insertion_order: 103,
    content: [
      '<% const stageIdx = Number(getvar("stat_data.关系.阶段索引", { defaults: 1 })); -%>',
      '<% const taskIcebreak = Boolean(getvar("stat_data.关系.当前阶段任务.破冰谈心", { defaults: false })); -%>',
      '<% const taskComfort = Boolean(getvar("stat_data.关系.当前阶段任务.真诚安抚烦恼", { defaults: false })); -%>',
      '<% const taskConfess = Boolean(getvar("stat_data.关系.当前阶段任务.正式告白回应", { defaults: false })); -%>',
      '<% if (stageIdx === 1 && !taskIcebreak) { -%>',
      '当前阶段（1/4 陌生合租）语义软任务判定须极其严格，仅当本轮正文明确达成全部要件时单独用精确路径置为 true（禁止整对象替换 /关系/当前阶段任务，不可提前编造或放宽标准）：',
      '- /关系/当前阶段任务/破冰谈心：必须双方卸下客套，聊到各自真实生活经历、画稿/工作烦恼或真实心事，形成明显拉近距离的深入交流才可置 true。反例一律不算：礼貌寒暄、初见对作息、客套约定、递水泡茶或几句普通日常搭话。',
      '<% } else if (stageIdx === 2 && !taskComfort) { -%>',
      '当前阶段（2/4 渐渐熟络）语义软任务判定须极其严格，仅当本轮正文明确达成全部要件时单独用精确路径置为 true（禁止整对象替换 /关系/当前阶段任务，不可提前编造或放宽标准）：',
      '- /关系/当前阶段任务/真诚安抚烦恼：必须林微明确袒露了自己在画稿、工作或生活中的具体烦恼或低落情绪，且陈言认真倾听并给出真诚安抚、使她情绪明显缓和才可置 true。反例一律不算：泛泛寒暄、顺口说句“别太累/辛苦了”、或林微并未流露真实困扰时的日常安慰。',
      '<% } else if (stageIdx === 3 && !taskConfess) { -%>',
      '当前阶段（3/4 心照不宣）语义软任务判定须极其严格，仅当本轮正文明确达成全部要件时单独用精确路径置为 true（禁止整对象替换 /关系/当前阶段任务，不可提前编造或放宽标准）：',
      '- /关系/当前阶段任务/正式告白回应：必须陈言在正文中明确表达恋爱告白（清楚点明想交往/成为恋人），且获得林微明确的正面接受回应才可置 true。反例一律不算：暧昧试探、玩笑式夸赞、单方面表白未获回应、或林微含糊回避/害羞岔开话题。',
      '<% } -%>',
    ].join('\n'),
  },
  {
    id: 4,
    comment: '04_[mvu_update] 记忆与衣着约定',
    insertion_order: 104,
    content: [
      '1. /记忆与扩展/最近事件：用一句 15~50 字的话概括本轮最新进展。',
      '2. /记忆与扩展/关键记忆：仅在出现值得长期记住的重要节点（破冰、约会、生理期照顾、重要约定、告白等）时追加 1 条简短记录，最多保留最近 10 条。',
      '3. /记忆与扩展/预留扩展/当前衣着简述（共同管理）：跨日会自动换装；仅当正文明确发生换衣、穿外套或更换家居服时才覆写。',
      '4. /记忆与扩展/预留扩展/待办约定：仅在两人明确约好某时某地做什么时写入简短约定，赴约或取消后重置为 "无"。',
    ].join('\n'),
  },
]

function extractDocComment(sourceText, fnName) {
  const pattern = new RegExp(`(/\\*\\*(?:(?!\\*/)[\\s\\S])*?\\*/)\\s*export function ${fnName}\\b`)
  const match = pattern.exec(sourceText)
  if (!match) return ''
  return match[1]
    .replace(/^\/\*\*\s*/, '')
    .replace(/\s*\*\/$/, '')
    .split('\n')
    .map(line => line.replace(/^\s*\*\s?/, ''))
    .join('\n')
    .trim()
}

function formatCodeSnippet(sourceText, fn) {
  const doc = extractDocComment(sourceText, fn.name)
  const header = `### 函数：\`${fn.name}\`` + (doc ? `\n${doc}` : '')
  return `${header}\n\n\`\`\`js\n${fn.toString()}\n\`\`\``
}

/**
 * 从真实插件源码（mvu-plugin/controller.mjs）自动生成只读 [mvu_code] 世界书条目（Single Source of Truth）。
 * 这些条目由 DSH Tavern 在前后台全程 0 Token 屏蔽，仅在世界书编辑器中供作者与玩家只读审阅。
 */
export function buildMvuCodeEntries() {
  const controllerSource = readFileSync(new URL('../mvu-plugin/controller.mjs', import.meta.url), 'utf8')
  const spec = [
    {
      id: 11,
      comment: '01_[mvu_code] 时空推进与跨日级联',
      insertion_order: 201,
      summary:
        '【只读 · 0 Token · 源码自动生成】负责 /时空/当前时间、/时空/累计天数、/时空/星期、/时空/时段、/时空/是否同处一室 的自动推进与派生计算，以及 /系统门控/* 多维纯程序注入门控（时空/日程/地点，含旧局无门控键时的安全跳过兜底）。',
      fns: [advanceTimeAndDay, deriveTimeSpaceFields, evaluateInjectionGates],
    },
    {
      id: 12,
      comment: '02_[mvu_code] 生理周期与每日作息',
      insertion_order: 202,
      summary:
        '【只读 · 0 Token · 源码自动生成】负责 /生理周期/* 28 天循环与体感映射、跨日 seededRandom 确定性作息/穿搭生成、生理期过滤外出、以及林微位置与陪伴延后说明的自动维护。',
      fns: [advanceCycleAndDailyState, deriveCycleAndScheduleFields],
    },
    {
      id: 13,
      comment: '03_[mvu_code] 好感动态封顶与阶段晋升',
      insertion_order: 203,
      summary:
        '【只读 · 0 Token · 源码自动生成】负责 /关系/好感度 生理期正向关怀 ×2 倍率与动态阶段上限封顶（25/55/80/100）、硬任务置位、程序硬天数闸门（1→2 满 2 天 / 2→3 满 4 天 / 3→4 满 7 天）、四阶段自动晋升及关系派生同步。',
      fns: [modulateAffectionProposal, evaluateStagePromotion, deriveRelationshipFields],
    },
  ]

  return spec.map(item => ({
    id: item.id,
    keys: [],
    comment: item.comment,
    enabled: true,
    constant: true,
    insertion_order: item.insertion_order,
    content: [
      item.summary,
      '来源文件：mvu-plugin/controller.mjs（由 build-mvu.mjs 自动提取真实生效源码）',
      '',
      ...item.fns.map(fn => formatCodeSnippet(controllerSource, fn)),
    ].join('\n\n'),
    extensions: {},
  }))
}

// 5 条传统世界书 EJS 动态条目（替代原静态大条目：按当下状态与 codeOnly 门控按需注入，非触发态 0 Token 静默）
export const dynamicWorldbookEntries = [
  {
    id: 10,
    comment: '01_[动态] 当前关系阶段边界',
    insertion_order: 91,
    content: [
      '<% const stageIdx = Number(getvar("stat_data.关系.阶段索引", { defaults: 1 })); -%>',
      '<% if (stageIdx === 1) { -%>',
      '【当前关系阶段 · 1/4 陌生合租】礼貌客气、保持分寸感，自然保持半步距离；亲密接触会被礼貌挡开，不会贸然进对方卧室。',
      '<% } else if (stageIdx === 2) { -%>',
      '【当前关系阶段 · 2/4 渐渐熟络】熟悉彼此作息，语气松弛自然、爱开小玩笑，愿意主动分享画稿与日常，可相约去街角咖啡馆。',
      '<% } else if (stageIdx === 3) { -%>',
      '【当前关系阶段 · 3/4 心照不宣】存在明显暧昧张力，会悄悄留意陈言的反应，被夸或靠近时容易脸红躲闪，可一起去晚风游乐场。',
      '<% } else { -%>',
      '【当前关系阶段 · 4/4 正式恋爱】已确立恋爱关系，自然亲昵、会轻微撒娇依赖，把陈言当成最亲密的人。',
      '<% } -%>',
    ].join('\n'),
  },
  {
    id: 14,
    comment: '02_[动态] 当前生理体感',
    insertion_order: 92,
    content: [
      '<% const phase = String(getvar("stat_data.生理周期.周期阶段", { defaults: "" })); -%>',
      '<% if (phase === "生理期") { -%>',
      '【当前生理体感 · 生理期】小腹微凉有点怕冷，偏爱热饮与安静陪伴；下午尽量留在公寓休息，婉拒外出吹风。',
      '<% } else if (phase === "经前敏感") { -%>',
      '【当前生理体感 · 经前敏感】情绪略微脆弱敏感，更需要温柔倾听与耐心回应。',
      '<% } -%>',
    ].join('\n'),
  },
  {
    id: 15,
    comment: '03_[动态] 当前时空与在场',
    insertion_order: 93,
    content: [
      '<% const shouldInject = Boolean(getvar("stat_data.系统门控.应当注入时空", { defaults: false })); -%>',
      '<% if (shouldInject) { -%>',
      '<% const day = getvar("stat_data.时空.累计天数", { defaults: 1 }); -%>',
      '<% const weekday = getvar("stat_data.时空.星期", { defaults: "周一" }); -%>',
      '<% const clock = getvar("stat_data.时空.当前时间", { defaults: "12:00" }); -%>',
      '<% const slot = getvar("stat_data.时空.时段", { defaults: "午后" }); -%>',
      '<% const heroLoc = getvar("stat_data.时空.主角位置", { defaults: "客厅画架" }); -%>',
      '<% const linweiLoc = getvar("stat_data.时空.林微位置", { defaults: "客厅画架" }); -%>',
      '<% const together = Boolean(getvar("stat_data.时空.是否同处一室", { defaults: true })); -%>',
      '<% const presence = getvar("stat_data.日程.林微在场状态", { defaults: "同处一室" }); -%>',
      '【当前时空与在场】第 <%= day %> 天 · <%= weekday %> <%= clock %>（<%= slot %>）',
      '- 位置：陈言在「<%= heroLoc %>」，林微在「<%= linweiLoc %>」（<%= together ? "同处一室" : presence %>）',
      '<% } -%>',
    ].join('\n'),
  },
  {
    id: 16,
    comment: '04_[动态] 今日日程与去向',
    insertion_order: 94,
    content: [
      '<% const shouldInject = Boolean(getvar("stat_data.系统门控.应当注入日程", { defaults: false })); -%>',
      '<% if (shouldInject) { -%>',
      '<% const activity = getvar("stat_data.日程.林微当前去向", { defaults: "" }); -%>',
      '<% const delay = String(getvar("stat_data.日程.陪伴延后说明", { defaults: "无" })); -%>',
      '<% const summary = getvar("stat_data.日程.今日作息概要", { defaults: "" }); -%>',
      '【今日日程与去向】林微当前：<%= activity %><% if (delay && delay !== "无") { %>（延后陪伴：<%= delay %>）<% } %>',
      '- 今日作息：<%= summary %>',
      '<% } -%>',
    ].join('\n'),
  },
  {
    id: 17,
    comment: '05_[动态] 当前可用地点',
    insertion_order: 95,
    content: [
      '<% const shouldInject = Boolean(getvar("stat_data.系统门控.应当注入地点", { defaults: false })); -%>',
      '<% if (shouldInject) { -%>',
      '<% const stageIdx = Number(getvar("stat_data.关系.阶段索引", { defaults: 1 })); -%>',
      '<% const heroLoc = String(getvar("stat_data.时空.主角位置", { defaults: "客厅画架" })); -%>',
      '<% const homeSet = ["客厅沙发", "客厅画架", "开放厨房", "我的卧室", "林微卧室", "洗手间", "浴室"]; -%>',
      '<% const atHome = homeSet.includes(heroLoc); -%>',
      '【当前可用地点】',
      '- 公寓室内：客厅沙发、客厅画架、开放厨房、我的卧室<% if (stageIdx >= 2) { %>、林微卧室<% } %>、洗手间、浴室',
      '- 城市室外：街区商店、公司<% if (stageIdx >= 2) { %>、街角咖啡馆<% } %><% if (stageIdx >= 3) { %>、晚风游乐场<% } %>',
      '- 当前所在区域：<%= atHome ? "公寓室内（" + heroLoc + "）" : "城市室外（" + heroLoc + "）" %>',
      '<% } -%>',
    ].join('\n'),
  },
]

const greeting = [
  '正午的阳光洒在客厅布艺沙发上，茶几摆着两只干净的马克杯。刚搬来合租的插画师林微穿着奶白色针织开衫和纯白短袖 T 恤，正站在落地窗旁的木质画架边收拢画笔，听见动静后转过身，礼貌地朝你点点头。',
  '',
  '“你好呀，刚才听见开门声，我还以为快递到了。”她把几支炭笔整齐放回颜料小推车里，声音轻柔而有分寸，“厨房我已经顺手收拾干净了。我上午一般在客厅画稿，下午一点半后会去街角咖啡馆写生——以后合租有什么作息习惯，我们可以先对一下？”',
  '',
  '<mvu-status/>',
].join('\n')

function buildExternalClassification() {
  const map = {}
  for (const path of LINWEI_MVU_CLASSIFICATION.codeOnly) {
    map[path] = { llm: false, code: true }
  }
  for (const path of LINWEI_MVU_CLASSIFICATION.coManaged) {
    map[path] = { llm: true, code: true }
  }
  return map
}

export function buildMvuCard({ includeIconAsset = false } = {}) {
  const statusHtml = readFileSync(new URL('./status-block.html', import.meta.url), 'utf8')
  const codeEntries = buildMvuCodeEntries()
  const updateEntries = mvuUpdateEntries.map(entry => ({
    id: entry.id,
    keys: [],
    comment: entry.comment,
    enabled: true,
    constant: true,
    insertion_order: entry.insertion_order,
    content: entry.content,
    extensions: {},
  }))

  const dynamicEntries = dynamicWorldbookEntries.map(entry => ({
    id: entry.id,
    keys: [],
    comment: entry.comment,
    enabled: true,
    constant: true,
    insertion_order: entry.insertion_order,
    content: entry.content,
    extensions: {},
  }))

  return {
    spec: 'chara_card_v3',
    spec_version: '3.0',
    data: {
      name: cardName,
      description: [
        '你扮演《同居女友》的女主角「林微」（24 岁自由插画师，温柔细腻、真实有分寸感），并以轻小说日常叙事风格描写现场画面与她的回应。',
        '{{user}} 扮演男主角「陈言」，是刚搬来与林微合租两居室公寓的新室友。对话和叙事中自然称呼他「陈言」或「你」。',
        '故事从陌生合租开始，随着日常相处、作息交错、彼此关心，循序渐进走过四个阶段：陌生合租 → 渐渐熟络 → 心照不宣 → 正式恋爱。',
        '严格遵循当前关系阶段的分寸感，不跳过阶段强行亲密；当两人未同处一室时，林微不知晓陈言此刻在别的房间做什么，禁止隔空面对面互动。',
        '不得代替{{user}}（陈言）发言、做决定或描写他的内心独白。',
      ].join('\n'),
      personality: '温柔细腻、真实有分寸感、略带慢热与生活气息的 24 岁自由插画师。',
      scenario: '第 1 天正午 12:00，刚搬进合租公寓的客厅画架旁，两人初次对作息。',
      first_mes: greeting,
      alternate_greetings: [],
      mes_example: '',
      system_prompt: '',
      post_history_instructions: [
        '只输出纯文字剧情正文（融合环境光影、神态微动作与林微的自然对话，节奏克制真实，约 100~260 字）。',
        '严格遵守当前时空、林微在场状态、关系阶段与生理体感；平稳期不要刻意提生理周期；未同处一室时不要描写面对面接触。',
        '状态块由程序读取 MVU 快照自动展示，变量由后台结算与轻量程序控制器维护；正文严禁输出状态栏、数值面板、HTML、代码块、UpdateVariable 或任何 JSON 协议文本。',
      ].join('\n'),
      creator: 'DSH Tavern Prototype',
      character_version: '0.2.0-mvu-controller',
      creator_notes:
        '《同居女友（林微）》纯文字 MVU + 轻量程序控制插件版：保持纯文字对话与轻量 <mvu-status/> 状态块，接入 ctx.tavern.registerMvuController 实现时空跨日、生理周期与作息、好感倍率封顶与四阶段晋升的程序化控制，拆分多条 [mvu_update] 并从真实插件源码自动生成 0 Token 只读 [mvu_code] 世界书条目。',
      tags: ['同居女友', '林微', '日常恋爱', '纯文字', 'MVU', '程序控制'],
      character_book: {
        name: '同居女友（林微）· MVU 世界书',
        entries: [
          {
            id: 0,
            keys: [],
            comment: '[initvar]同居女友初始变量',
            enabled: false,
            constant: false,
            insertion_order: 100,
            content: JSON.stringify(initialVariables, null, 2),
            extensions: {},
          },
          ...updateEntries,
          ...dynamicEntries,
          ...codeEntries,
        ],
      },
      extensions: {
        dsh_tavern: {
          schemaVersion: 1,
          assetBindings: { boundPackIds: [] },
          stage: { enabled: false },
          mvuClassification: buildExternalClassification(),
        },
        tavern_helper: {
          scripts: [],
          variables: {},
        },
        regex_scripts: [
          {
            id: 'linwei-mvu-status-view',
            scriptName: '林微 MVU 纯文字状态块',
            findRegex: '/<mvu-status\\s*\\/>/g',
            replaceString: '```html\n' + statusHtml + '\n```',
            placement: [2],
            disabled: false,
            markdownOnly: true,
            promptOnly: false,
            runOnEdit: true,
          },
          {
            id: 'linwei-mvu-status-strip',
            scriptName: '从模型历史移除状态块占位符',
            findRegex: '/\\n*<mvu-status\\s*\\/>/g',
            replaceString: '',
            placement: [2],
            disabled: false,
            markdownOnly: false,
            promptOnly: true,
            runOnEdit: true,
          },
        ],
      },
      ...(includeIconAsset
        ? {
            assets: [
              { type: 'icon', uri: 'embeded://assets/icon/images/main.png', name: 'main', ext: 'png' },
            ],
          }
        : {}),
    },
  }
}
