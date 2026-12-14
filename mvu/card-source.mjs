import { readFileSync } from 'node:fs'
import {
  LINWEI_MVU_CLASSIFICATION,
  LINWEI_MVU_DERIVED,
  LINWEI_MVU_FOREGROUND_HIDDEN,
  advanceTimeAndDay,
  advanceCycleAndDailyState,
  modulateAffectionProposal,
  evaluateStagePromotion,
  resolveLinweiWorldbookGate,
  buildAfternoonPhoneInitialVariables,
  buildFridayScheduleInitialVariables,
} from '../mvu-plugin/controller.mjs'
import {
  applyLinweiWechatTool,
  applyLinweiMomentTool,
  applyPlayerWechatMessage,
  applyPlayerMomentAction,
  buildPhoneTurnReminder,
} from '../mvu-plugin/phone.mjs'
import {
  evaluateAppointmentTiming,
  applyAppointmentTool,
  buildAppointmentTurnReminder,
  buildAppointmentSettlementSection,
} from '../mvu-plugin/appointments.mjs'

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
        本轮经过分钟: { llm: true, code: true, hint: '仅表示本轮消耗分钟数，用 set 填本轮实际耗时，每轮结算推进时间后程序自动归零' },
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
        周期天数: { llm: false, code: true, kind: 'derived' },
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
        好感度: { llm: true, code: true, hint: '默认 0 分制，按正文真实情绪价值提交变化提议（-8~+3），生理期倍率、每日 +5 上限与阶段封顶由程序处理' },
        阶段索引: { llm: false, code: true, kind: 'stateful' },
        关系阶段: { llm: false, code: true, kind: 'derived' },
        阶段好感上限: { llm: false, code: true, kind: 'derived' },
        林微心境: { llm: true, code: false },
      },
    },
  },
  记忆与扩展: {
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
    今日好感已涨: 0,
    今日好感统计日: 1,
    $meta: {
      limits: {
        时空注入计数: { min: 0, integer: true },
        应当注入时空: { values: [true, false] },
        距上次时空注入轮数: { min: 0, integer: true },
        应当注入日程: { values: [true, false] },
        应当注入地点: { values: [true, false] },
        今日好感已涨: { min: 0, integer: true },
        今日好感统计日: { min: 1, integer: true },
      },
      classification: {
        时空注入计数: { llm: false, code: true, kind: 'derived' },
        应当注入时空: { llm: false, code: true, kind: 'derived' },
        距上次时空注入轮数: { llm: false, code: true, kind: 'derived' },
        应当注入日程: { llm: false, code: true, kind: 'derived' },
        应当注入地点: { llm: false, code: true, kind: 'derived' },
        今日好感已涨: { llm: false, code: true, kind: 'stateful' },
        今日好感统计日: { llm: false, code: true, kind: 'stateful' },
      },
    },
  },
  $meta: {
    strictSet: true,
    visibility: {
      '/系统门控': 'unlisted',
    },
  },
}

// 拆分后的 6 条精简 [mvu_update] 规则（3 条常驻 + 3 条由 registerWorldbookGate 按阶段与完成态动态开关的纯中文软任务条目，仅保留纯业务规则）
export const mvuUpdateEntries = [
  {
    id: 1,
    comment: '01_[mvu_update] 时空与移动',
    enabled: true,
    insertion_order: 101,
    content: [
      '1. /时空/本轮经过分钟（整数 0~720）：仅表示本轮消耗的分钟数，每轮结算推进时间后由程序自动归零。请用 set（replace）填写本轮实际耗时，严禁累加历史值：短对话/发微信 1~3（简短对话也可不更新，程序默认推进 +2 分钟），普通聊天 3~8，吃饭/通勤/泡茶/做饭/逛街/写生/睡觉等按正文实际时长估算。',
      '   - 剧情快进/时间跳跃：当玩家或正文明确快进时间（例如「一抬头已经晚上九点半了」「一觉醒来已经是第二天早上九点」）时，不要误判当前时钟陈旧而只填 5 分钟，必须按目标时间与当前 /时空/当前时间 的真实分钟差填写 /时空/本轮经过分钟（单轮上限 720 分钟，跨天会自动进位）。',
      '2. /时空/主角位置：仅当陈言在正文中明确移动到新地点时更新，须取限定场景名之一。',
      '3. /时空/林微位置：平时无需更新，程序会按今日作息自动切换；仅当剧情中林微因陈言邀约同行、或主动留步陪伴而偏离原定作息时才更新。',
      '4. /日程/陪伴延后说明：仅当林微明确为了陪陈言而推迟原定作息时写入简短说明（如"推迟去咖啡馆，先在客厅喝茶"）；到期或分开后由程序自动清空，无需手动维护。',
    ].join('\n'),
  },
  {
    id: 2,
    comment: '02_[mvu_update] 关系与心境',
    enabled: true,
    insertion_order: 102,
    content: [
      '1. /关系/好感度：实行「默认 0 分制」，宁缺毋滥，单轮按真实情绪价值评分（单轮范围 -8 ~ +3）：',
      '   - 默认变化为 0：普通日常寒暄、客套问答、随口夸一句、单轮无实质推进的闲聊一律不加分（0）；',
      '   - +1 ~ +2：有真诚倾听、细心照顾、记住她的习惯/生理期递热饮、认真交流画稿等带来真实情绪价值的举动；',
      '   - +3（单轮上限，极罕见）：仅在关键时刻雪中送炭、兑现重要约定或深度情感突破时给出；',
      '   - -1 ~ -6（扣分比加分容易，严重冒犯可至 -8）：冒犯、越界、敷衍、冷漠、食言或无视边界；',
      '   - 无需自行计算每日上限、阶段好感上限或生理期加倍，程序会自动处理倍率、每日 +5 上限与阶段封顶。',
      '2. /关系/林微心境：按本轮正文氛围取限定枚举之一（礼貌克制 / 放松温和 / 微红脸颊 / 眉眼弯弯 / 依恋亲昵 / 略显无奈 / 疲惫敏感）。',
    ].join('\n'),
  },
  {
    id: 3,
    comment: '03a_[mvu_update] 阶段1软任务·破冰谈心',
    enabled: false,
    insertion_order: 103,
    content: [
      '/关系/当前阶段任务/破冰谈心（阶段 1/4 陌生合租软任务，判定须极其严格，不可提前编造或放宽标准）：',
      '必须双方卸下客套，聊到各自真实生活经历、画稿/工作烦恼或真实心事，形成明显拉近距离的深入交流才可置为 true。反例一律不算：礼貌寒暄、初见对作息、客套约定、递水泡茶或几句普通日常搭话。',
    ].join('\n'),
  },
  {
    id: 4,
    comment: '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼',
    enabled: false,
    insertion_order: 104,
    content: [
      '/关系/当前阶段任务/真诚安抚烦恼（阶段 2/4 渐渐熟络软任务，判定须极其严格，不可提前编造或放宽标准）：',
      '必须林微明确袒露了自己在画稿、工作或生活中的具体烦恼或低落情绪，且陈言认真倾听并给出真诚安抚、使她情绪明显缓和才可置为 true。反例一律不算：泛泛寒暄、顺口说句“别太累/辛苦了”、或林微并未流露真实困扰时的日常安慰。',
    ].join('\n'),
  },
  {
    id: 5,
    comment: '03c_[mvu_update] 阶段3软任务·正式告白回应',
    enabled: false,
    insertion_order: 105,
    content: [
      '/关系/当前阶段任务/正式告白回应（阶段 3/4 心照不宣软任务，判定须极其严格，不可提前编造或放宽标准）：',
      '必须陈言在正文中明确表达恋爱告白（清楚点明想交往/成为恋人），且获得林微明确的正面接受回应才可置为 true。反例一律不算：暧昧试探、玩笑式夸赞、单方面表白未获回应、或林微含糊回避/害羞岔开话题。',
    ].join('\n'),
  },
  {
    id: 6,
    comment: '04_[mvu_update] 记忆与衣着约定',
    enabled: true,
    insertion_order: 106,
    content: [
      '1. /记忆与扩展/关键记忆：仅在出现值得长期记住的重要节点（破冰、约会、生理期照顾、重要约定、告白等）时追加 1 条简短记录，最多保留最近 10 条。',
      '   - 写法示例：对 /记忆与扩展/关键记忆 使用 replace 传入扁平字符串数组（如 ["旧记忆1", "第5天约好周六去市立美术馆"]），勿用 add / -、insert 或嵌套数组。',
      '2. /记忆与扩展/预留扩展/当前衣着简述：跨日会自动换装；仅当正文明确发生换衣、穿外套或更换家居服时才更新。',
      '3. /记忆与扩展/预留扩展/待办约定：仅作简短备忘；带具体时间点的约定优先使用后台 schedule_appointment 工具管理（由程序自动到点提醒）。',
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

function formatDerivedDagOverview(derivedSpec) {
  const rows = [
    '### 声明式变量依赖图（MVU Derived DAG）',
    '共 ' + Object.keys(derivedSpec).length + ' 个声明式派生节点（自动归入 codeOnly 且默认对前后台双向隐身；引擎按拓扑顺序级联求值，`/force` 仅解锁基础变量、派生节点始终由 DAG 唯一权威推导）：',
    '',
    '| 派生目标路径 | 上游依赖 (deps) | 守卫 (when) | 说明 |',
    '| --- | --- | --- | --- |',
  ]
  for (const [targetPath, def] of Object.entries(derivedSpec)) {
    const depsText = Array.isArray(def.deps) && def.deps.length ? def.deps.map(d => `\`${d}\``).join(', ') : '无'
    const guardText = typeof def.when === 'function' ? '`has(/系统门控)`' : '无'
    const desc = String(def.description || '').replace(/\|/g, '\\|')
    rows.push(`| \`${targetPath}\` | ${depsText} | ${guardText} | ${desc} |`)
  }
  return rows.join('\n')
}

const FOREGROUND_HIDDEN_REASONS = Object.freeze({
  '/时空/本轮经过分钟': '后台结算临时耗时字段（非 codeOnly），不暴露给前台目录与读取工具',
  '/关系/当前阶段任务': '隐藏各阶段软/硬任务清单（含非 codeOnly 软任务），防止前台提前剧透后续阶段任务',
})

function formatForegroundVisibilityOverview(hiddenPaths, hideAllUpdates, hideDirectory) {
  const rows = [
    '### 前台可见性隔离策略（codeOnly/derived 默认隐身 + foregroundHidden + hideAllUpdatesFromForeground + hideDirectoryFromForeground）',
    `- \`hideDirectoryFromForeground: ${Boolean(hideDirectory)}\`：彻底关闭前台 \`<variable_directory>\` 注入并隐藏 \`tavern_read_variables\` 工具（前台 0 变量目录、0 \`tavern_read_variables\`，全部状态走动态世界书 + \`schedule_read\`）。`,
    `- \`hideAllUpdatesFromForeground: ${Boolean(hideAllUpdates)}\`：彻底关闭所有前台变量变更 diff 回灌（0 变量变更回灌），前台状态更新全交由动态世界书精准按需注入。`,
    `- **引擎默认隐身**：全部 ${LINWEI_MVU_CLASSIFICATION.codeOnly.length} 个 \`codeOnly\` 基础变量（含 \`/系统门控/*\`、\`/关系/阶段索引\`、\`/时空/累计天数\` 等）与 ${Object.keys(LINWEI_MVU_DERIVED).length} 个 \`derived\` 派生节点（含 \`/生理周期/*\`、\`/关系/阶段好感上限\` 等）均由引擎默认对前台隐身，无需重复声明。`,
    `- \`foregroundHidden\`（保留 ${hiddenPaths.length} 条非 codeOnly 的内部/剧透 LLM 变量路径作为旧版引擎与路径级兜底，不影响玩家状态栏、后台结算与动态世界书）：`,
    '',
    '| 前台隐藏非 codeOnly 路径 | 说明 |',
    '| --- | --- |',
  ]
  for (const p of hiddenPaths) {
    const reason = FOREGROUND_HIDDEN_REASONS[p] || '内部/敏感 LLM 变量，仅后台与状态栏使用'
    rows.push(`| \`${p}\` | ${reason} |`)
  }
  return rows.join('\n')
}

/**
 * 从真实插件源码（mvu-plugin/controller.mjs）自动生成只读 [mvu_code] 世界书条目（Single Source of Truth）。
 * 这些条目由 DSH Tavern 在前后台全程 0 Token 屏蔽，仅在世界书编辑器中供作者与玩家只读审阅。
 */
export function buildMvuCodeEntries() {
  const controllerSource = readFileSync(new URL('../mvu-plugin/controller.mjs', import.meta.url), 'utf8')
  const phoneSource = readFileSync(new URL('../mvu-plugin/phone.mjs', import.meta.url), 'utf8')
  const appointmentsSource = readFileSync(new URL('../mvu-plugin/appointments.mjs', import.meta.url), 'utf8')
  const spec = [
    {
      id: 11,
      comment: '01_[mvu_code] 声明式派生变量依赖图 (DAG)',
      insertion_order: 201,
      sourceLabel: 'mvu-plugin/controller.mjs',
      sourceText: controllerSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】声明全部 16 个纯派生变量的拓扑依赖图（LINWEI_MVU_DERIVED）：涵盖时空星期/时段/在场/同处一室、28 天生理周期链、林微当前去向、关系阶段/好感上限/好感达标，以及带 when 守卫的 /系统门控/* 多维注入门控。',
      extraMarkdown: formatDerivedDagOverview(LINWEI_MVU_DERIVED),
      fns: [],
    },
    {
      id: 12,
      comment: '02_[mvu_code] 时空推进与每日作息',
      insertion_order: 202,
      sourceLabel: 'mvu-plugin/controller.mjs',
      sourceText: controllerSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】负责 /时空/当前时间 与 /时空/累计天数 的自动推进和 24:00 跨日进位、跨日 seededRandom 确定性作息/穿搭生成、生理期过滤外出、以及林微默认位置与陪伴延后说明维护。',
      fns: [advanceTimeAndDay, advanceCycleAndDailyState],
    },
    {
      id: 13,
      comment: '03_[mvu_code] 好感动态封顶与阶段晋升',
      insertion_order: 203,
      sourceLabel: 'mvu-plugin/controller.mjs',
      sourceText: controllerSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】负责 /关系/好感度 单轮 [-8, +3] 限幅、生理期正向关怀 ×2 倍率、每日 +5 正增长硬上限（含跨日重置与旧局兼容兜底）与动态阶段上限封顶（25/55/80/100）、硬任务置位、程序硬天数闸门（1→2 满 2 天 / 2→3 满 4 天 / 3→4 满 7 天）与四阶段自动晋升。',
      fns: [modulateAffectionProposal, evaluateStagePromotion],
    },
    {
      id: 14,
      comment: '04_[mvu_code] 世界书动态开关门控',
      insertion_order: 204,
      sourceLabel: 'mvu-plugin/controller.mjs',
      sourceText: controllerSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】接入 ctx.tavern.registerMvuController({ foregroundHidden, hideAllUpdatesFromForeground: true, hideDirectoryFromForeground: true }) 极简前台隔离（前台 0 变量目录、0 变量变更回灌、0 tavern_read_variables，全部状态走动态世界书 + schedule_read；保留 codeOnly/derived 默认隐身与 2 条 foregroundHidden 作为旧版引擎兜底）与 ctx.tavern.registerWorldbookGate 动态门控。',
      extraMarkdown: formatForegroundVisibilityOverview(LINWEI_MVU_FOREGROUND_HIDDEN, true, true),
      fns: [resolveLinweiWorldbookGate],
    },
    {
      id: 15,
      comment: '05_[mvu_code] 随身手机模块',
      insertion_order: 205,
      sourceLabel: 'mvu-plugin/phone.mjs',
      sourceText: phoneSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】不单开手机 Agent，直接复用主前台对话：提供 phone_wechat 与 phone_moment 两个结构化前台工具、saveTurnData 时间线安全快照、洗浴/入睡 0 Token 状态感知扣押、0 Token 点赞 Fast Path 与醒来后按需唤醒的 turnSection 提醒，配合右侧栏纯文字「随身手机」面板（mvu-plugin/client.js）。',
      fns: [
        applyLinweiWechatTool,
        applyLinweiMomentTool,
        applyPlayerWechatMessage,
        applyPlayerMomentAction,
        buildPhoneTurnReminder,
      ],
    },
    {
      id: 16,
      comment: '06_[mvu_code] 约定提醒模块',
      insertion_order: 206,
      sourceLabel: 'mvu-plugin/appointments.mjs',
      sourceText: appointmentsSource,
      summary:
        '【只读 · 0 Token · 源码自动生成】统一日程与约定时间轴引擎：自动按工作日/周末幂等铺设日常日程（修改/完成/取消后绝不被覆盖复活），向后台结算 Agent 注册完整 CRUD 工具 schedule_appointment（list/add/update/complete/cancel/delete），向前台注册只读查询工具 schedule_read，使用 publishOutput/readOutput 严格绑定 (turn, textVersion) 时间线，并在前台 turnSection 注入统一轻柔非强制到点提醒（远期 0 噪音），同步推送状态栏「📅 日程与约定」。',
      fns: [
        evaluateAppointmentTiming,
        applyAppointmentTool,
        buildAppointmentTurnReminder,
        buildAppointmentSettlementSection,
      ],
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
      `来源文件：${item.sourceLabel}（由 build-mvu.mjs 自动提取真实生效源码）`,
      ...(item.extraMarkdown ? ['', item.extraMarkdown] : []),
      ...(item.fns.length ? ['', ...item.fns.map(fn => formatCodeSnippet(item.sourceText, fn))] : []),
    ].join('\n\n'),
    extensions: {},
  }))
}

// 11 条由 registerWorldbookGate 动态开关的前台世界书条目（默认 enabled: false）：
// - 9 条纯中文独立条目（零 EJS 条件分支）：4 阶段边界 + 2 生理体感 + 3 解锁地点
// - 2 条极简数值插值条目（去掉外层 if，由 gate 直接控制开关）：时空与在场 + 今日日程与去向
export const dynamicWorldbookEntries = [
  {
    id: 21,
    comment: '[阶段1] 陌生合租边界',
    enabled: false,
    insertion_order: 81,
    content: '【当前关系阶段 · 1/4 陌生合租】礼貌客气、保持分寸感，自然保持半步距离；亲密接触会被礼貌挡开，不会贸然进对方卧室。',
  },
  {
    id: 22,
    comment: '[阶段2] 渐渐熟络边界',
    enabled: false,
    insertion_order: 82,
    content: '【当前关系阶段 · 2/4 渐渐熟络】熟悉彼此作息，语气松弛自然、爱开小玩笑，愿意主动分享画稿与日常，可相约去街角咖啡馆。',
  },
  {
    id: 23,
    comment: '[阶段3] 心照不宣边界',
    enabled: false,
    insertion_order: 83,
    content: '【当前关系阶段 · 3/4 心照不宣】存在明显暧昧张力，会悄悄留意陈言的反应，被夸或靠近时容易脸红躲闪，可一起去晚风游乐场。',
  },
  {
    id: 24,
    comment: '[阶段4] 正式恋爱边界',
    enabled: false,
    insertion_order: 84,
    content: '【当前关系阶段 · 4/4 正式恋爱】已确立恋爱关系，自然亲昵、会轻微撒娇依赖，把陈言当成最亲密的人。',
  },
  {
    id: 25,
    comment: '[生理] 生理期体感',
    enabled: false,
    insertion_order: 85,
    content: '【当前生理体感 · 生理期】小腹微凉有点怕冷，偏爱热饮与安静陪伴；下午尽量留在公寓休息，婉拒外出吹风。',
  },
  {
    id: 26,
    comment: '[生理] 经前敏感体感',
    enabled: false,
    insertion_order: 86,
    content: '【当前生理体感 · 经前敏感】情绪略微脆弱敏感，更需要温柔倾听与耐心回应。',
  },
  {
    id: 27,
    comment: '[地点] 公寓与基础城市场景',
    enabled: false,
    insertion_order: 87,
    content: [
      '【可用地点 · 公寓与基础城市场景】',
      '- 公寓室内：客厅沙发、客厅画架、开放厨房、我的卧室、林微卧室（非邀约不擅入）、洗手间、浴室',
      '- 城市基础场景：街区商店、公司',
    ].join('\n'),
  },
  {
    id: 28,
    comment: '[地点] 街角咖啡馆',
    enabled: false,
    insertion_order: 88,
    content: '【已解锁地点 · 街角咖啡馆】安静临窗的街角咖啡馆，林微常来写生找灵感，适合一起喝手冲聊天或约会。',
  },
  {
    id: 29,
    comment: '[地点] 晚风游乐场',
    enabled: false,
    insertion_order: 89,
    content: '【已解锁地点 · 晚风游乐场】傍晚亮起灯光的晚风游乐场，适合两人并肩散步、坐摩天轮的暧昧约会。',
  },
  {
    id: 30,
    comment: '[时空] 当前时空与在场',
    enabled: false,
    insertion_order: 91,
    content: [
      '【当前时空与在场】第 <%= getvar("stat_data.时空.累计天数", { defaults: 1 }) %> 天 · <%= getvar("stat_data.时空.星期", { defaults: "周一" }) %> <%= getvar("stat_data.时空.当前时间", { defaults: "12:00" }) %>（<%= getvar("stat_data.时空.时段", { defaults: "午后" }) %>）',
      '- 位置：陈言在「<%= getvar("stat_data.时空.主角位置", { defaults: "客厅画架" }) %>」，林微在「<%= getvar("stat_data.时空.林微位置", { defaults: "客厅画架" }) %>」（<%= getvar("stat_data.时空.是否同处一室", { defaults: true }) ? "同处一室" : getvar("stat_data.日程.林微在场状态", { defaults: "各自独处" }) %>）',
    ].join('\n'),
  },
  {
    id: 31,
    comment: '[日程] 今日日程与去向',
    enabled: false,
    insertion_order: 92,
    content: [
      '<% const delay = String(getvar("stat_data.日程.陪伴延后说明", { defaults: "无" })); -%>',
      '【今日日程与去向】林微当前：<%= getvar("stat_data.日程.林微当前去向", { defaults: "" }) %><%= delay && delay !== "无" ? "（延后陪伴：" + delay + "）" : "" %>',
      '- 今日作息：<%= getvar("stat_data.日程.今日作息概要", { defaults: "" }) %>',
    ].join('\n'),
  },
]

export const afternoonPhoneInitialVariables = buildAfternoonPhoneInitialVariables(initialVariables)
export const fridayScheduleInitialVariables = buildFridayScheduleInitialVariables(initialVariables)

const greeting = [
  '正午的阳光洒在客厅布艺沙发上，茶几摆着两只干净的马克杯。刚搬来合租的插画师林微穿着奶白色针织开衫和纯白短袖 T 恤，正站在落地窗旁的木质画架边收拢画笔，听见动静后转过身，礼貌地朝你点点头。',
  '',
  '“你好呀，刚才听见开门声，我还以为快递到了。”她把几支炭笔整齐放回颜料小推车里，声音轻柔而有分寸，“厨房我已经顺手收拾干净了。我上午一般在客厅画稿，下午一点半后会去街角咖啡馆写生——以后合租有什么作息习惯，我们可以先对一下？”',
].join('\n')

export const afternoonPhoneGreetingBody = [
  '周四下午两点半，写字楼的空调风带着一点让人犯困的凉意。刚把手里那份文档收尾，你靠在公司工位椅背上松了口气，桌角的咖啡杯早就凉透了。',
  '',
  '和林微合租已是第四天。前几日对过作息、顺手加了微信后，两人虽还保持着恰到好处的分寸，平日里却已经能很自然地搭话。照她的习惯，这个点她大概正在楼下街角咖啡馆靠窗的位置写生。',
  '',
  '正想着，扣在键盘旁的手机轻轻震了两下，屏幕亮起——是林微发来的新微信。',
].join('\n')

export const afternoonPhoneGreeting = [
  afternoonPhoneGreetingBody,
  '',
  '<initvar>',
  JSON.stringify(afternoonPhoneInitialVariables, null, 2),
  '</initvar>',
].join('\n')

export const fridayScheduleGreetingBody = [
  '周五上午十一点三十五分，客厅落地窗透进一层清亮温和的日光。合租已是第五天，两人对彼此的节奏早已熟络，各自在客厅画架旁忙活了一整个上午——你刚把笔记本电脑合上，林微也把画笔插回笔筒，顺手将手里的画稿文件保存好。',
  '',
  '“呼，上午这一波总算收尾啦。”她精神饱满地轻轻伸了个小懒腰，端起茶几上的温水抿了一口，目光落在墙上的挂钟上，眉眼弯起一点松弛的笑意，“还有二十多分钟就到十二点了，等会儿我们就在客厅一起吃午饭吧？下午我照常去街角咖啡馆写生，晚饭后还能按之前说好的，七点去江边慢慢散个步。”',
].join('\n')

export const fridayScheduleGreeting = [
  fridayScheduleGreetingBody,
  '',
  '<initvar>',
  JSON.stringify(fridayScheduleInitialVariables, null, 2),
  '</initvar>',
].join('\n')

function buildExternalClassification() {
  const map = {}
  for (const path of LINWEI_MVU_CLASSIFICATION.codeOnly) {
    map[path] = { llm: false, code: true }
  }
  for (const path of Object.keys(LINWEI_MVU_DERIVED)) {
    map[path] = { llm: false, code: true, kind: 'derived' }
  }
  for (const path of LINWEI_MVU_CLASSIFICATION.coManaged) {
    map[path] = { llm: true, code: true }
  }
  return map
}

export function buildMvuCard({ includeIconAsset = false } = {}) {
  const codeEntries = buildMvuCodeEntries()
  const updateEntries = mvuUpdateEntries.map(entry => ({
    id: entry.id,
    keys: [],
    comment: entry.comment,
    enabled: entry.enabled ?? true,
    constant: true,
    insertion_order: entry.insertion_order,
    content: entry.content,
    extensions: {},
  }))

  const dynamicEntries = dynamicWorldbookEntries.map(entry => ({
    id: entry.id,
    keys: [],
    comment: entry.comment,
    enabled: entry.enabled ?? false,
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
        '玩家扮演男主角「陈言」，是刚搬来与林微合租两居室公寓的新室友。对话和叙事中自然称呼他「陈言」或「你」。',
        '故事从陌生合租开始，随着日常相处、作息交错、彼此关心，循序渐进走过四个阶段：陌生合租 → 渐渐熟络 → 心照不宣 → 正式恋爱。',
        '严格遵循当前关系阶段的分寸感，不跳过阶段强行亲密；当两人未同处一室时，林微不知晓陈言此刻在别的房间做什么，禁止隔空面对面互动。',
        '不得代替玩家（陈言）发言、做决定或描写他的内心独白。',
      ].join('\n'),
      personality: '温柔细腻、真实有分寸感、略带慢热与生活气息的 24 岁自由插画师。',
      scenario: '',
      first_mes: greeting,
      alternate_greetings: [afternoonPhoneGreeting, fridayScheduleGreeting],
      mes_example: '',
      system_prompt: '',
      post_history_instructions: [
        '只输出纯文字剧情正文（融合环境光影、神态微动作与林微的自然对话，节奏克制真实，约 100~260 字）。',
        '严格遵守当前时空、林微在场状态、关系阶段与生理体感；平稳期不要刻意提生理周期；未同处一室时不要描写面对面接触。',
        '状态块由程序读取 MVU 快照自动展示，变量由后台结算与轻量程序控制器维护；正文严禁输出状态栏、数值面板、HTML、代码块、UpdateVariable 或任何 JSON 协议文本。',
      ].join('\n'),
      creator: 'DSH Tavern Prototype',
      character_version: '0.5.0-mvu-phone',
      creator_notes:
        '《同居女友（林微）》纯文字 MVU + 声明式派生 DAG + 世界书动态门控 + 随身手机 + 约定提醒版：保持纯文字对话与一体化 5 页签状态栏，接入 ctx.tavern.registerMvuController / registerWorldbookGate、随身手机（phone_wechat / phone_moment + 时间线安全快照 + 洗浴/入睡 0 Token 扣押）与后台约定提醒（schedule_appointment + 到点三档提醒 + 状态栏待履行约定清单），并从真实插件源码自动生成 6 条 0 Token 只读 [mvu_code] 条目。',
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
          mvuVisibility: {
            '/系统门控': 'unlisted',
          },
        },
        tavern_helper: {
          scripts: [],
          variables: {},
        },
        regex_scripts: [
          {
            id: 'linwei-mvu-status-strip',
            scriptName: '清理旧版状态块占位符（由一体化 5 页签插件视图渲染）',
            findRegex: '/\\n*<mvu-status\\s*\\/>/g',
            replaceString: '',
            placement: [2],
            disabled: false,
            markdownOnly: true,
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
