// 《同居女友（林微）》纯文字 MVU 轻量程序控制模块（Single Source of Truth）
// 本文件同时作为运行期插件逻辑与 [mvu_code] 只读世界书条目的唯一源码来源。

export const WEEKDAYS = Object.freeze(['周一', '周二', '周三', '周四', '周五', '周六', '周日'])
export const OPENING_PRESET_DEFAULT = 'default'
export const OPENING_PRESET_AFTERNOON_PHONE = 'afternoon-phone'
export const OPENING_PRESET_FRIDAY_SCHEDULE = 'friday-schedule'

export const STAGE_CONFIG = Object.freeze({
  1: { name: '陌生合租', cap: 25, minDayToPromote: 2 },
  2: { name: '渐渐熟络', cap: 55, minDayToPromote: 4 },
  3: { name: '心照不宣', cap: 80, minDayToPromote: 7 },
  4: { name: '正式恋爱', cap: 100, minDayToPromote: null },
})

export const DEFAULT_TURN_MINUTES = 2
export const INITIAL_CYCLE_DAY = 27
export const KEY_MEMORY_MAX_ITEMS = 10
export const SINGLE_TURN_AFFECTION_MIN = -8
export const SINGLE_TURN_AFFECTION_MAX = 3
export const DAILY_AFFECTION_GAIN_CAP = 5
export const CARE_KEYWORDS_RE = /热茶|热水|热饮|红糖|姜茶|暖水袋|暖宝宝|揉肚子|照顾|关心|安抚|陪伴|体贴|盖被|煮粥|煮汤|温水|抱抱/

export const NORMAL_DAILY_SCHEDULES = Object.freeze([
  {
    summary:
      '07:00-09:30 开放厨房煮早茶吃早餐；09:30-13:30 客厅画架赶插画商稿；13:30-17:30 街角咖啡馆靠窗写生；17:30-20:00 开放厨房准备晚饭；20:00-21:45 客厅沙发放松聊天；21:45-22:20 浴室洗热水澡；22:20后 林微卧室休息',
    afternoon: { location: '街角咖啡馆', activity: '在街角咖啡馆靠窗写生' },
  },
  {
    summary:
      '07:00-09:30 开放厨房烤吐司冲热茶；09:30-13:30 客厅画架整理封面线稿；13:30-17:30 街角咖啡馆喝手冲找灵感；17:30-20:00 开放厨房煲汤做晚饭；20:00-21:45 客厅沙发翻画册聊天；21:45-22:20 浴室洗热水澡；22:20后 林微卧室休息',
    afternoon: { location: '街角咖啡馆', activity: '在街角咖啡馆喝手冲找灵感' },
  },
  {
    summary:
      '07:00-09:30 开放厨房煮小米粥；09:30-13:30 客厅画架给角色上色；13:30-17:30 街区商店采买画材与日用品；17:30-20:00 开放厨房做家常菜；20:00-21:45 客厅沙发听轻音乐放松；21:45-22:20 浴室洗热水澡；22:20后 林微卧室休息',
    afternoon: { location: '街区商店', activity: '在街区商店采买画材与日用品' },
  },
])

export const PERIOD_DAILY_SCHEDULES = Object.freeze([
  {
    summary:
      '07:00-09:30 开放厨房冲红糖姜茶；09:30-13:30 客厅沙发盖薄毯慢节奏修稿；13:30-17:30 林微卧室捂暖水袋小憩；17:30-20:00 开放厨房煮温热清淡晚饭；20:00-21:45 客厅沙发窝着喝热饮；21:45-22:20 浴室冲温水澡；22:20后 林微卧室早早休息',
    afternoon: { location: '林微卧室', activity: '因生理期留在卧室捂暖水袋休息' },
  },
  {
    summary:
      '07:00-09:30 开放厨房热牛奶吃早餐；09:30-13:30 客厅沙发靠抱枕回客户消息；13:30-17:30 客厅沙发裹针织毯安静看画册；17:30-20:00 开放厨房简单煮面；20:00-21:45 客厅沙发泡温茶放松；21:45-22:20 浴室冲温水澡；22:20后 林微卧室早早休息',
    afternoon: { location: '客厅沙发', activity: '因生理期留在客厅沙发裹毯休息' },
  },
])

export const NORMAL_OUTFITS = Object.freeze([
  '奶白针织开衫 · 纯白短袖T恤 · 白色中筒棉袜',
  '浅杏色亚麻衬衫 · 米色棉质长裙 · 浅灰居家短袜',
  '雾霾蓝薄卫衣 · 浅灰运动长裤 · 白色棉袜',
  '燕麦色薄毛衣 · 深蓝牛仔裤 · 米白中筒袜',
])

export const PERIOD_OUTFITS = Object.freeze([
  '暖米色加厚针织开衫 · 柔软棉质长袖家居服 · 加厚羊毛袜',
  '浅驼色宽松绒面卫衣 · 保暖棉绒长裤 · 暖白中筒厚袜',
])

/**
 * 变量双维度权属声明（非派生部分）：
 * - codeOnly：仅由 tick 推进或硬门槛置位的有状态程序变量；所有 derived DAG 目标路径由引擎自动归入 codeOnly，无需重复声明
 * - coManaged：共同管理变量（LLM 按剧情提议/覆写，程序执行调制与默认推进）
 * - 未列出的变量默认归属仅 LLM 管理
 */
export const LINWEI_MVU_CLASSIFICATION = Object.freeze({
  codeOnly: [
    '/时空/累计天数',
    '/时空/当前时间',
    '/日程/今日作息概要',
    '/关系/阶段索引',
    '/关系/当前阶段任务/咖啡馆偶遇或约会',
    '/系统门控/今日好感已涨',
    '/系统门控/今日好感统计日',
  ],
  coManaged: [
    '/时空/本轮经过分钟',
    '/关系/好感度',
    '/时空/林微位置',
    '/日程/陪伴延后说明',
    '/记忆与扩展/预留扩展/当前衣着简述',
  ],
})

/**
 * 前台 LLM 隐藏路径声明（foregroundHidden）：
 * 仅声明非 codeOnly 的内部/剧透 LLM 变量（所有 codeOnly 基础变量与 derived 派生节点已由引擎默认对前台隐身，无需重复列入）。
 * 配合 hideAllUpdatesFromForeground: true 与 hideDirectoryFromForeground: true，
 * 彻底做到前台 0 变量目录、0 变量变更回灌、0 tavern_read_variables，全部状态走动态世界书 + schedule_read；
 * 保留 foregroundHidden 作为旧版引擎与路径级策略兜底，不影响玩家状态栏（status-block.html）、后台结算与世界书动态门控。
 */
export const LINWEI_MVU_FOREGROUND_HIDDEN = Object.freeze([
  '/时空/本轮经过分钟',
  '/关系/当前阶段任务',
])

function normalizePointer(path) {
  const text = String(path || '').trim()
  if (!text) return ''
  return text.startsWith('/stat_data/') ? text.slice('/stat_data'.length) : text
}

function hasOperationOn(ops, targetPath) {
  if (!Array.isArray(ops) || !ops.length) return false
  const target = normalizePointer(targetPath)
  return ops.some(op => normalizePointer(op?.path) === target)
}

function hasDailyAffectionTracker(state) {
  const gate = state?.系统门控
  return Boolean(
    gate &&
      typeof gate === 'object' &&
      !Array.isArray(gate) &&
      Object.hasOwn(gate, '今日好感已涨') &&
      Object.hasOwn(gate, '今日好感统计日'),
  )
}

/**
 * 解析本轮实际消耗分钟数（防滚雪球 + 兼容脏旧存档）：
 * - 以虚拟基线 0 依次折叠本轮针对 /时空/本轮经过分钟 的操作：
 *   - delta（增量）视为在 0 基础上累加，即便旧存档 baseline 残留脏值（如 16），delta +2 也只算 2 分钟而非 18 分钟；
 *   - replace / add / insert 直接取本轮提交值；
 * - 若本轮未触碰该字段，则回退默认 +2 分钟。
 */
export function resolveTurnElapsedMinutes({ state, llmOperations, toolOperations }) {
  const ops = [
    ...(Array.isArray(toolOperations) ? toolOperations : []),
    ...(Array.isArray(llmOperations) ? llmOperations : []),
  ].filter(op => normalizePointer(op?.path) === '/时空/本轮经过分钟')

  if (!ops.length) return DEFAULT_TURN_MINUTES

  let raw = 0
  let hasNumericValue = false
  for (const op of ops) {
    if (op.op === 'remove') continue
    const val = Number(op.value)
    if (!Number.isFinite(val)) continue
    if (op.op === 'delta') raw += val
    else raw = val
    hasNumericValue = true
  }

  if (!hasNumericValue) {
    const fallback = Number(state?.时空?.本轮经过分钟)
    if (!Number.isFinite(fallback)) return DEFAULT_TURN_MINUTES
    raw = fallback
  }

  return Math.max(0, Math.min(720, Math.round(raw)))
}

function willTurnCrossDay({ baseline, state, llmOperations, toolOperations }) {
  const src = baseline || state
  const baseMinutes = parseClockMinutes(src?.时空?.当前时间)
  const elapsedMinutes = resolveTurnElapsedMinutes({ baseline, state, llmOperations, toolOperations })
  return Math.floor((baseMinutes + elapsedMinutes) / 1440) > 0
}

export function parseClockMinutes(clockText) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(clockText || '').trim())
  if (!match) return 12 * 60
  const hh = Math.max(0, Math.min(23, Number(match[1])))
  const mm = Math.max(0, Math.min(59, Number(match[2])))
  return hh * 60 + mm
}

export function formatClockMinutes(totalMinutes) {
  const mod = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440
  const hh = String(Math.floor(mod / 60)).padStart(2, '0')
  const mm = String(mod % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

export function computeCycleDay(day) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1))
  return ((((INITIAL_CYCLE_DAY - 1 + (normalizedDay - 1)) % 28) + 28) % 28) + 1
}

export function resolveCyclePhase(cycleDay) {
  const day = Math.max(1, Math.min(28, Math.floor(Number(cycleDay) || 1)))
  if (day <= 5) return '生理期'
  if (day <= 13) return '卵泡期'
  if (day <= 16) return '排卵期'
  if (day >= 25) return '经前敏感'
  return '黄体期'
}

export function resolveCycleSensation(cycleDay, cyclePhase) {
  const phase = String(cyclePhase || resolveCyclePhase(cycleDay))
  if (phase === '生理期') return '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
  if (phase === '经前敏感') return '情绪略微脆弱，更需要温柔倾听'
  return '平稳'
}

export function resolveTimeSlot(clockText) {
  const minutes = parseClockMinutes(clockText)
  if (minutes < 6 * 60) return '深夜'
  if (minutes < 11 * 60) return '上午'
  if (minutes < 17 * 60) return '午后'
  if (minutes < 19 * 60) return '傍晚'
  return '夜晚'
}

export function resolvePresenceStatus(clockText, heroLoc, linweiLoc) {
  const minutes = parseClockMinutes(clockText)
  if (linweiLoc === '浴室' && minutes >= 21 * 60 + 45 && minutes < 22 * 60 + 20) return '洗浴中'
  if (linweiLoc === '林微卧室' && (minutes >= 22 * 60 + 20 || minutes < 7 * 60)) return '已入睡'
  return heroLoc && heroLoc === linweiLoc ? '同处一室' : '各自独处'
}

export function resolveScheduleSlot(clockText, scheduleSummary, isPeriod) {
  const minutes = parseClockMinutes(clockText)
  const summary = String(scheduleSummary || '')
  if (minutes >= 22 * 60 + 20 || minutes < 7 * 60) {
    return { location: '林微卧室', activity: '已在卧室休息入睡' }
  }
  if (minutes >= 21 * 60 + 45) {
    return { location: '浴室', activity: '正在浴室洗热水澡' }
  }
  if (minutes >= 20 * 60) {
    return { location: '客厅沙发', activity: isPeriod ? '在客厅沙发窝着喝热饮' : '在客厅沙发放松聊天' }
  }
  if (minutes >= 17 * 60 + 30) {
    return { location: '开放厨房', activity: '在开放厨房准备晚饭' }
  }
  if (minutes >= 13 * 60 + 30) {
    if (summary.includes('捂暖水袋小憩')) {
      return { location: '林微卧室', activity: '因生理期在卧室捂暖水袋小憩' }
    }
    if (summary.includes('裹针织毯')) {
      return { location: '客厅沙发', activity: '因生理期在客厅沙发裹毯休息' }
    }
    if (summary.includes('街区商店')) {
      return { location: '街区商店', activity: '在街区商店采买画材与日用品' }
    }
    if (summary.includes('街角咖啡馆')) {
      return { location: '街角咖啡馆', activity: '在街角咖啡馆靠窗写生' }
    }
    if (isPeriod) {
      return { location: '林微卧室', activity: '因生理期在卧室捂暖水袋小憩' }
    }
    return { location: '街角咖啡馆', activity: '在街角咖啡馆靠窗写生' }
  }
  if (minutes >= 9 * 60 + 30) {
    return isPeriod
      ? { location: '客厅沙发', activity: '在客厅沙发盖薄毯慢节奏处理画稿' }
      : { location: '客厅画架', activity: '在客厅画架旁赶插画商稿' }
  }
  return { location: '开放厨房', activity: isPeriod ? '在开放厨房冲红糖姜茶' : '在开放厨房准备早餐' }
}

/**
 * [时空推进与跨日级联]
 * 由 LLM 提交的 /时空/本轮经过分钟 驱动时钟推进并自动按 24:00 跨日进位；
 * 消费后 tick 会将 /时空/本轮经过分钟 归零，且以虚拟基线 0 解析 delta 操作（兼容旧存档残留脏值，彻底杜绝滚雪球）；
 * 若本轮 LLM 未修改 本轮经过分钟，则默认推进 +2 分钟（彻底避免 LLM 算 60 进制）。
 */
export function advanceTimeAndDay({ baseline, state, llmOperations, toolOperations }) {
  const baseMinutes = parseClockMinutes(baseline?.时空?.当前时间)
  const elapsedMinutes = resolveTurnElapsedMinutes({ baseline, state, llmOperations, toolOperations })

  const nextTotal = baseMinutes + elapsedMinutes
  const daysAdded = Math.floor(nextTotal / 1440)
  const nextTime = formatClockMinutes(nextTotal)
  const baseDay = Math.max(1, Math.floor(Number(baseline?.时空?.累计天数) || 1))
  const nextDay = baseDay + daysAdded

  return { elapsedMinutes, daysAdded, nextTime, nextDay }
}

/**
 * [每日作息、穿搭与陪伴延后推进]
 * 跨日时用 seededRandom('daily-schedule') / ('daily-outfit') 确定性生成次日作息与穿搭；
 * 生理期（第 1~5 天）自动过滤外出写生改为室内休息，并切换保暖居家穿搭；
 * 非跨日时按当前时刻作息表更新林微默认位置，并在分开/就寝/洗浴时自动清理陪伴延后说明。
 */
export function advanceCycleAndDailyState({
  baseline,
  state,
  daysAdded,
  nextDay,
  nextTime,
  llmOperations,
  toolOperations,
  seededRandom,
}) {
  const set = {}
  const signals = []
  const resolvedNextDay = Math.max(
    1,
    Math.floor(Number(nextDay || Number(baseline?.时空?.累计天数 || 1) + daysAdded) || 1),
  )
  const baseCycleDay = Number.isFinite(Number(baseline?.生理周期?.周期天数))
    ? Math.max(1, Math.min(28, Math.floor(Number(baseline.生理周期.周期天数))))
    : computeCycleDay(baseline?.时空?.累计天数 || 1)
  const nextCycleDay =
    daysAdded > 0
      ? ((((baseCycleDay - 1 + daysAdded) % 28) + 28) % 28) + 1
      : baseCycleDay
  const isPeriod = nextCycleDay <= 5

  let scheduleSummary = String(state?.日程?.今日作息概要 || NORMAL_DAILY_SCHEDULES[0].summary)

  if (daysAdded > 0) {
    const schedulePool = isPeriod ? PERIOD_DAILY_SCHEDULES : NORMAL_DAILY_SCHEDULES
    const pickedSchedule = seededRandom('daily-schedule').pick(schedulePool)
    scheduleSummary = pickedSchedule.summary
    set['/日程/今日作息概要'] = scheduleSummary

    const outfitTouched =
      hasOperationOn(llmOperations, '/记忆与扩展/预留扩展/当前衣着简述') ||
      hasOperationOn(toolOperations, '/记忆与扩展/预留扩展/当前衣着简述')
    if (!outfitTouched) {
      const outfitPool = isPeriod ? PERIOD_OUTFITS : NORMAL_OUTFITS
      set['/记忆与扩展/预留扩展/当前衣着简述'] = seededRandom('daily-outfit').pick(outfitPool)
    }

    if (hasDailyAffectionTracker(state)) {
      set['/系统门控/今日好感已涨'] = 0
      set['/系统门控/今日好感统计日'] = resolvedNextDay
    }

    const cycleTag = isPeriod ? '（生理期，下午改为室内休息）' : nextCycleDay >= 25 ? '（经前敏感）' : ''
    signals.push(`跨日进入第 ${resolvedNextDay} 天${cycleTag}`)
  }

  // 解析当前时刻对应的默认作息地点与陪伴延后清理
  const minutes = parseClockMinutes(nextTime)
  const delayTouched = hasOperationOn(llmOperations, '/日程/陪伴延后说明')
  const locTouched = hasOperationOn(llmOperations, '/时空/林微位置')
  let delayNote = String(state?.日程?.陪伴延后说明 || '无').trim() || '无'

  const heroLoc = String(state?.时空?.主角位置 || '')
  const currentLinweiLoc = String(state?.时空?.林微位置 || '')
  const isBedOrBath = minutes >= 21 * 60 + 45 || minutes < 7 * 60

  if (!delayTouched && delayNote !== '无') {
    if (daysAdded > 0 || isBedOrBath || (heroLoc && currentLinweiLoc && heroLoc !== currentLinweiLoc)) {
      delayNote = '无'
      set['/日程/陪伴延后说明'] = '无'
    }
  }

  const slot = resolveScheduleSlot(nextTime, scheduleSummary, isPeriod)
  let nextLinweiLoc = currentLinweiLoc || slot.location
  if (!locTouched) {
    if (delayNote !== '无' && !isBedOrBath && daysAdded === 0) {
      nextLinweiLoc = currentLinweiLoc || slot.location
    } else {
      nextLinweiLoc = slot.location
      if (nextLinweiLoc !== currentLinweiLoc) set['/时空/林微位置'] = nextLinweiLoc
    }
  }

  return { set, signals, nextCycleDay, nextLinweiLoc, delayNote, scheduleSummary }
}

/**
 * [好感度单轮限幅、每日上限、生理期关怀倍率与动态阶段封顶]
 * 拦截 LLM 提交的 /关系/好感度 提议：
 * 1) 先将原始单轮增量收束在 [-8, +3]（扣分保留 -8，正向收紧至 +3）；
 * 2) 生理期（或经前敏感）出现递热茶/温柔安抚等正向关怀时触发 ×2 倍率；
 * 3) 按当前阶段好感上限（25 / 55 / 80 / 100）动态封顶，彻底杜绝跨阶段溢出；
 * 4) 若 /系统门控 包含 今日好感已涨 与 今日好感统计日，则进一步施加每日 +5 正增长硬上限，
 *    并通过 codeDeltas 原子落盘（跨日自动归零；旧局缺少这两键时安全跳过写入，仅保留单轮与阶段限幅）。
 */
export function modulateAffectionProposal({ baseline, state, llmOperations = [], toolOperations = [], storyText }) {
  const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(state?.关系?.阶段索引) || 1)))
  const stageInfo = STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]
  const cap = Number.isFinite(Number(state?.关系?.阶段好感上限))
    ? Math.min(stageInfo.cap, Number(state.关系.阶段好感上限))
    : stageInfo.cap
  const current = Math.max(0, Math.round(Number(state?.关系?.好感度) || 0))
  const cyclePhase = String(state?.生理周期?.周期阶段 || '')
  const hasCareContext = CARE_KEYWORDS_RE.test(String(storyText || ''))

  const currentDay = Math.max(1, Math.floor(Number(state?.时空?.累计天数) || 1))
  const hasTracker = hasDailyAffectionTracker(state)
  const prevTrackedDay = hasTracker ? Math.max(1, Math.floor(Number(state.系统门控.今日好感统计日) || 1)) : currentDay
  const prevTodayGained = hasTracker ? Math.max(0, Math.round(Number(state.系统门控.今日好感已涨) || 0)) : 0
  let todayGained = hasTracker && currentDay !== prevTrackedDay ? 0 : prevTodayGained

  const modulated = []
  const signals = []
  let runningAffection = current
  const nextOps = llmOperations.map(op => {
    if (normalizePointer(op?.path) !== '/关系/好感度') return op
    let rawDelta = 0
    if (op.op === 'delta' && typeof op.value === 'number' && Number.isFinite(op.value)) {
      rawDelta = op.value
    } else if (op.op === 'replace' && typeof op.value === 'number' && Number.isFinite(op.value)) {
      rawDelta = op.value - runningAffection
    } else {
      return op
    }

    const roundedRaw = Math.round(rawDelta)
    const clampedDelta = Math.max(SINGLE_TURN_AFFECTION_MIN, Math.min(SINGLE_TURN_AFFECTION_MAX, roundedRaw))
    const multiplier =
      clampedDelta > 0 && (cyclePhase === '生理期' || cyclePhase === '经前敏感') && hasCareContext ? 2 : 1
    const adjustedDelta = clampedDelta * multiplier
    const stageCappedValue = Math.max(0, Math.min(cap, runningAffection + adjustedDelta))
    const netGain = stageCappedValue - runningAffection

    let nextValue = stageCappedValue
    let dailyCapped = false
    if (hasTracker && netGain > 0) {
      const remaining = Math.max(0, DAILY_AFFECTION_GAIN_CAP - todayGained)
      const allowedGain = Math.min(netGain, remaining)
      nextValue = runningAffection + allowedGain
      if (allowedGain < netGain) {
        dailyCapped = true
        signals.push(`今日好感增长已达每日上限 +${DAILY_AFFECTION_GAIN_CAP}（本日剩余额度 ${remaining}）`)
      }
      todayGained += allowedGain
    }

    if (clampedDelta !== roundedRaw) {
      signals.push(
        `单轮好感提议 ${roundedRaw > 0 ? '+' : ''}${roundedRaw} 已限幅为 ${clampedDelta > 0 ? '+' : ''}${clampedDelta}`,
      )
    }
    if (multiplier > 1) {
      signals.push(`${cyclePhase}贴心关怀触发好感 ×${multiplier}`)
    }
    if (runningAffection + adjustedDelta > cap) {
      signals.push(`好感度已达当前阶段上限 ${cap}（需完成阶段任务后晋升）`)
    }
    modulated.push({
      path: '/stat_data/关系/好感度',
      proposedDelta: rawDelta,
      clampedDelta,
      multiplier,
      cap,
      ...(hasTracker ? { dailyCap: DAILY_AFFECTION_GAIN_CAP, dailyCapped, todayGainedAfter: todayGained } : {}),
      before: runningAffection,
      after: nextValue,
    })
    runningAffection = nextValue
    return { op: 'replace', path: op.path, value: nextValue }
  })

  const codeDeltas = {}
  if (hasTracker && !willTurnCrossDay({ baseline, state, llmOperations, toolOperations })) {
    const gainedDelta = todayGained - prevTodayGained
    const dayDelta = currentDay - prevTrackedDay
    if (gainedDelta !== 0) codeDeltas['/系统门控/今日好感已涨'] = gainedDelta
    if (dayDelta !== 0) codeDeltas['/系统门控/今日好感统计日'] = dayDelta
  }

  return { operations: nextOps, codeDeltas, modulated, signals }
}

/**
 * [硬任务置位与四阶段自动晋升]
 * 1) 双方在「街角咖啡馆」同处一室时，自动置位硬任务 咖啡馆偶遇或约会 = true；
 * 2) 强制校验程序硬天数门槛（阶段 1→2 需累计天数 >= 2，阶段 2→3 需 >= 4，阶段 3→4 需 >= 7）；
 * 3) 当当前阶段的全部硬任务（好感达标、同居天数达标、咖啡馆偶遇或约会）与软任务（LLM 语义判定）均达成时，
 *    自动晋升 /关系/阶段索引（1→2→3→4）。
 */
export function evaluateStagePromotion({ state, nextLinweiLoc, nextTime, nextDay }) {
  const set = {}
  const signals = []
  const heroLoc = String(state?.时空?.主角位置 || '')
  const linweiLoc = String(nextLinweiLoc || state?.时空?.林微位置 || '')
  const minutes = parseClockMinutes(nextTime || state?.时空?.当前时间)
  const isBedOrBath =
    (linweiLoc === '浴室' && minutes >= 21 * 60 + 45 && minutes < 22 * 60 + 20) ||
    (linweiLoc === '林微卧室' && (minutes >= 22 * 60 + 20 || minutes < 7 * 60))
  const isTogether = Boolean(heroLoc && heroLoc === linweiLoc && !isBedOrBath)

  const tasks = state?.关系?.当前阶段任务 || {}
  let cafeDone = Boolean(tasks.咖啡馆偶遇或约会)
  if (!cafeDone && isTogether && heroLoc === '街角咖啡馆') {
    cafeDone = true
    set['/关系/当前阶段任务/咖啡馆偶遇或约会'] = true
    signals.push('达成阶段硬任务：街角咖啡馆偶遇/约会')
  }

  const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(state?.关系?.阶段索引) || 1)))
  const stageInfo = STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]
  const affection = Math.round(Number(state?.关系?.好感度) || 0)
  const affectionReached = affection >= stageInfo.cap
  const currentDay = Math.max(1, Math.floor(Number(nextDay || state?.时空?.累计天数) || 1))
  const minDay = Number(stageInfo.minDayToPromote || 1)
  const dayReached = currentDay >= minDay

  let tasksReady = false
  if (stageIdx === 1) {
    tasksReady = affectionReached && Boolean(tasks.破冰谈心)
  } else if (stageIdx === 2) {
    tasksReady = affectionReached && cafeDone && Boolean(tasks.真诚安抚烦恼)
  } else if (stageIdx === 3) {
    tasksReady = affectionReached && Boolean(tasks.正式告白回应)
  }

  const canPromote = tasksReady && dayReached

  if (tasksReady && !dayReached && stageIdx < 4) {
    signals.push(`阶段 ${stageIdx}→${stageIdx + 1} 需同居满 ${minDay} 天（当前第 ${currentDay} 天）`)
  }

  if (canPromote && stageIdx < 4) {
    const nextIdx = stageIdx + 1
    set['/关系/阶段索引'] = nextIdx
    signals.push(`关系阶段晋升：阶段 ${nextIdx}/4 · ${STAGE_CONFIG[nextIdx].name}`)
  }

  return { set, signals }
}

/**
 * [声明式派生变量依赖图（MVU Derived DAG）]
 * 全部 16 个纯派生变量由 DSH Tavern 引擎按拓扑顺序自动级联求值：
 * - 自动归类为 codeOnly（默认对前后台双向隐身，除非单节点显式声明 foregroundVisible: true）；
 * - 作为唯一权威来源，/force 仅解锁基础变量，派生路径始终由 DAG 唯一推导，禁止直改；
 * - /系统门控/* 全部挂载 when: ({ has }) => has('/系统门控') 守卫，兼容旧局缺少容器时安全跳过。
 */
export const LINWEI_MVU_DERIVED = Object.freeze({
  '/时空/星期': {
    deps: ['/时空/累计天数'],
    description: '由累计天数按 7 天循环推算星期（第 1 天为周一）',
    compute: ({ get }) => WEEKDAYS[(Math.max(1, Math.floor(Number(get('/时空/累计天数')) || 1)) - 1) % 7],
  },
  '/时空/时段': {
    deps: ['/时空/当前时间'],
    description: '由当前时间映射为深夜 / 上午 / 午后 / 傍晚 / 夜晚',
    compute: ({ get }) => resolveTimeSlot(get('/时空/当前时间')),
  },
  '/日程/林微在场状态': {
    deps: ['/时空/当前时间', '/时空/主角位置', '/时空/林微位置'],
    description: '结合当前时间与双方位置判断同处一室、各自独处、洗浴中或已入睡',
    compute: ({ get }) =>
      resolvePresenceStatus(
        get('/时空/当前时间'),
        String(get('/时空/主角位置') || ''),
        String(get('/时空/林微位置') || ''),
      ),
  },
  '/时空/是否同处一室': {
    deps: ['/时空/主角位置', '/时空/林微位置', '/日程/林微在场状态'],
    description: '判断陈言与林微是否在同一地点且处于同处一室状态',
    compute: ({ get }) => {
      const heroLoc = String(get('/时空/主角位置') || '')
      const linweiLoc = String(get('/时空/林微位置') || '')
      return Boolean(heroLoc && heroLoc === linweiLoc && get('/日程/林微在场状态') === '同处一室')
    },
  },
  '/生理周期/周期天数': {
    deps: ['/时空/累计天数'],
    description: '由累计天数与前一轮周期天数按 28 天周期循环推算（同日保持、跨日递增取模）',
    compute: ({ get, getPrevious }) => {
      const nextDay = Math.max(1, Math.floor(Number(get('/时空/累计天数')) || 1))
      const prevDayRaw = Number(getPrevious?.('/时空/累计天数'))
      const prevCycleRaw = Number(getPrevious?.('/生理周期/周期天数'))
      if (Number.isFinite(prevDayRaw) && prevDayRaw >= 1 && Number.isFinite(prevCycleRaw) && prevCycleRaw >= 1) {
        const dayDelta = nextDay - Math.floor(prevDayRaw)
        const baseCycle = Math.max(1, Math.min(28, Math.floor(prevCycleRaw)))
        return ((((baseCycle - 1 + dayDelta) % 28) + 28) % 28) + 1
      }
      return computeCycleDay(nextDay)
    },
  },
  '/生理周期/周期阶段': {
    deps: ['/生理周期/周期天数'],
    description: '由周期天数映射 5 阶段：生理期(1-5)/卵泡期(6-13)/排卵期(14-16)/黄体期(17-24)/经前敏感(25-28)',
    compute: ({ get }) => resolveCyclePhase(get('/生理周期/周期天数')),
  },
  '/生理周期/体感状态': {
    deps: ['/生理周期/周期天数', '/生理周期/周期阶段'],
    description: '由周期天数与周期阶段映射生理期/经前敏感体感与情绪提示',
    compute: ({ get }) => resolveCycleSensation(get('/生理周期/周期天数'), get('/生理周期/周期阶段')),
  },
  '/日程/林微当前去向': {
    deps: [
      '/时空/当前时间',
      '/时空/林微位置',
      '/日程/今日作息概要',
      '/日程/陪伴延后说明',
      '/日程/林微在场状态',
      '/生理周期/周期阶段',
    ],
    description: '综合时刻、作息表、在场状态、陪伴延后与生理期状态派生林微当前去向文案',
    compute: ({ get }) => {
      const clockText = String(get('/时空/当前时间') || '12:00')
      const linweiLoc = String(get('/时空/林微位置') || '')
      const delayNote = String(get('/日程/陪伴延后说明') || '无').trim()
      const presenceStatus = String(get('/日程/林微在场状态') || '')
      const isPeriod = String(get('/生理周期/周期阶段') || '') === '生理期'
      const slot = resolveScheduleSlot(clockText, get('/日程/今日作息概要'), isPeriod)
      if (presenceStatus === '洗浴中') return '正在浴室洗热水澡'
      if (presenceStatus === '已入睡') return '已在卧室休息入睡'
      if (delayNote && delayNote !== '无') return `在${linweiLoc}陪伴陈言（${delayNote}）`
      if (linweiLoc && linweiLoc !== slot.location) return `在${linweiLoc}活动`
      return slot.activity
    },
  },
  '/关系/关系阶段': {
    deps: ['/关系/阶段索引'],
    description: '由阶段索引(1-4)映射关系阶段名称（陌生合租 / 渐渐熟络 / 心照不宣 / 正式恋爱）',
    compute: ({ get }) => {
      const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(get('/关系/阶段索引')) || 1)))
      return (STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]).name
    },
  },
  '/关系/阶段好感上限': {
    deps: ['/关系/阶段索引'],
    description: '由阶段索引(1-4)映射当前阶段好感度上限（25 / 55 / 80 / 100）',
    compute: ({ get }) => {
      const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(get('/关系/阶段索引')) || 1)))
      return (STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]).cap
    },
  },
  '/关系/当前阶段任务/好感达标': {
    deps: ['/关系/好感度', '/关系/阶段好感上限'],
    description: '判断当前好感度是否达到本阶段好感上限',
    compute: ({ get }) => Math.round(Number(get('/关系/好感度')) || 0) >= Number(get('/关系/阶段好感上限') || 25),
  },
  '/系统门控/应当注入时空': {
    deps: ['/时空/累计天数', '/时空/当前时间', '/时空/时段', '/时空/主角位置', '/时空/林微位置', '/日程/林微在场状态'],
    when: ({ has }) => has('/系统门控'),
    description: '跨日、跨时段、本轮经过≥30分钟、位置/在场变化或距上次注入≥5轮时放行时空条目注入',
    compute: ({ get, getPrevious }) => {
      const prevDay = Math.max(1, Math.floor(Number(getPrevious('/时空/累计天数')) || 1))
      const nextDay = Math.max(1, Math.floor(Number(get('/时空/累计天数')) || 1))
      const prevTime = getPrevious('/时空/当前时间')
      const nextTime = get('/时空/当前时间')
      const prevSlot = String(getPrevious('/时空/时段') || resolveTimeSlot(prevTime))
      const nextSlot = String(get('/时空/时段') || resolveTimeSlot(nextTime))
      const elapsedMinutes = Math.max(
        0,
        nextDay * 1440 + parseClockMinutes(nextTime) - (prevDay * 1440 + parseClockMinutes(prevTime)),
      )
      const prevHeroLoc = String(getPrevious('/时空/主角位置') || '')
      const nextHeroLoc = String(get('/时空/主角位置') || '')
      const prevLinweiLoc = String(getPrevious('/时空/林微位置') || '')
      const nextLinweiLoc = String(get('/时空/林微位置') || '')
      const locationChanged = prevHeroLoc !== nextHeroLoc || prevLinweiLoc !== nextLinweiLoc
      const prevPresence = String(
        getPrevious('/日程/林微在场状态') || resolvePresenceStatus(prevTime, prevHeroLoc, prevLinweiLoc),
      )
      const nextPresence = String(get('/日程/林微在场状态') || '')
      const prevGap = Math.max(0, Math.floor(Number(getPrevious('/系统门控/距上次时空注入轮数')) || 0))
      return Boolean(
        nextDay !== prevDay ||
          prevSlot !== nextSlot ||
          elapsedMinutes >= 30 ||
          locationChanged ||
          prevPresence !== nextPresence ||
          prevGap >= 5,
      )
    },
  },
  '/系统门控/时空注入计数': {
    deps: ['/系统门控/应当注入时空'],
    when: ({ has }) => has('/系统门控'),
    description: '本轮放行时空注入时累计递增 1',
    compute: ({ get, getPrevious }) => {
      const prevCount = Math.max(0, Math.floor(Number(getPrevious('/系统门控/时空注入计数')) || 0))
      return get('/系统门控/应当注入时空') ? prevCount + 1 : prevCount
    },
  },
  '/系统门控/距上次时空注入轮数': {
    deps: ['/系统门控/应当注入时空'],
    when: ({ has }) => has('/系统门控'),
    description: '本轮放行时空注入时归零，否则递增 1 供 5 轮防遗忘门控判定',
    compute: ({ get, getPrevious }) => {
      const prevGap = Math.max(0, Math.floor(Number(getPrevious('/系统门控/距上次时空注入轮数')) || 0))
      return get('/系统门控/应当注入时空') ? 0 : prevGap + 1
    },
  },
  '/系统门控/应当注入日程': {
    deps: ['/时空/累计天数', '/时空/当前时间', '/日程/今日作息概要', '/日程/陪伴延后说明', '/生理周期/周期天数'],
    when: ({ has }) => has('/系统门控'),
    description: '跨日、日程段切换或陪伴延后说明变化时放行日程条目注入',
    compute: ({ get, getPrevious }) => {
      const prevDay = Math.max(1, Math.floor(Number(getPrevious('/时空/累计天数')) || 1))
      const nextDay = Math.max(1, Math.floor(Number(get('/时空/累计天数')) || 1))
      const prevCycleDay = Math.max(1, Math.min(28, Math.floor(Number(getPrevious('/生理周期/周期天数')) || 1)))
      const nextCycleDay = Math.max(1, Math.min(28, Math.floor(Number(get('/生理周期/周期天数')) || 1)))
      const prevSchedSlot = resolveScheduleSlot(
        getPrevious('/时空/当前时间'),
        getPrevious('/日程/今日作息概要'),
        prevCycleDay <= 5,
      )
      const nextSchedSlot = resolveScheduleSlot(
        get('/时空/当前时间'),
        get('/日程/今日作息概要'),
        nextCycleDay <= 5,
      )
      const prevDelay = String(getPrevious('/日程/陪伴延后说明') || '无').trim() || '无'
      const nextDelay = String(get('/日程/陪伴延后说明') || '无').trim() || '无'
      return Boolean(
        nextDay !== prevDay ||
          prevSchedSlot.location !== nextSchedSlot.location ||
          prevSchedSlot.activity !== nextSchedSlot.activity ||
          prevDelay !== nextDelay,
      )
    },
  },
  '/系统门控/应当注入地点': {
    deps: ['/时空/主角位置', '/时空/林微位置', '/关系/阶段索引'],
    when: ({ has }) => has('/系统门控'),
    description: '主角/林微地点变化或阶段变化解锁新地点时放行地点条目注入',
    compute: ({ get, getPrevious }) => {
      const locationChanged =
        String(getPrevious('/时空/主角位置') || '') !== String(get('/时空/主角位置') || '') ||
        String(getPrevious('/时空/林微位置') || '') !== String(get('/时空/林微位置') || '')
      const prevStageIdx = Math.max(1, Math.min(4, Math.floor(Number(getPrevious('/关系/阶段索引')) || 1)))
      const curStageIdx = Math.max(1, Math.min(4, Math.floor(Number(get('/关系/阶段索引')) || 1)))
      return Boolean(locationChanged || curStageIdx !== prevStageIdx)
    },
  },
})

/**
 * [世界书动态开关门控]
 * 接入 ctx.tavern.registerWorldbookGate，按当前 statData 状态与执行阶段（foreground / settlement）
 * 精准控制各纯中文独立条目、软任务 [mvu_update] 与 2 条插值条目的 enabled 开关，未命中项 0 Token 不注入：
 * 1) settlement（后台结算）：仅开启当前阶段且尚未完成的那 1 条软任务 [mvu_update]；完成后或阶段 4 全部关闭；
 * 2) foreground（前台对话）：
 *    - 阶段边界 4 选 1（仅开当前阶段索引对应的纯中文边界条目）；
 *    - 生理体感按 周期阶段 仅在 生理期 / 经前敏感 时开启对应 1 条，平稳期两条全关；
 *    - 时空、日程与可用地点按 /系统门控/* 控制开关（旧局缺少 系统门控 时默认放行），街角咖啡馆需阶段 >= 2、晚风游乐场需阶段 >= 3。
 */
export function resolveLinweiWorldbookGate({ stage, statData } = {}) {
  const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(statData?.关系?.阶段索引) || 1)))
  const tasks = statData?.关系?.当前阶段任务 || {}

  if (stage === 'settlement') {
    return {
      '03a_[mvu_update] 阶段1软任务·破冰谈心': stageIdx === 1 && !Boolean(tasks.破冰谈心),
      '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': stageIdx === 2 && !Boolean(tasks.真诚安抚烦恼),
      '03c_[mvu_update] 阶段3软任务·正式告白回应': stageIdx === 3 && !Boolean(tasks.正式告白回应),
    }
  }

  const cyclePhase = String(statData?.生理周期?.周期阶段 || '')
  const gate = statData?.系统门控
  const hasGate = Boolean(gate && typeof gate === 'object' && !Array.isArray(gate))
  const injectTimeSpace = hasGate ? Boolean(gate.应当注入时空) : true
  const injectSchedule = hasGate ? Boolean(gate.应当注入日程) : true
  const injectLocations = hasGate ? Boolean(gate.应当注入地点) : true

  return {
    '[阶段1] 陌生合租边界': stageIdx === 1,
    '[阶段2] 渐渐熟络边界': stageIdx === 2,
    '[阶段3] 心照不宣边界': stageIdx === 3,
    '[阶段4] 正式恋爱边界': stageIdx === 4,
    '[生理] 生理期体感': cyclePhase === '生理期',
    '[生理] 经前敏感体感': cyclePhase === '经前敏感',
    '[时空] 当前时空与在场': injectTimeSpace,
    '[日程] 今日日程与去向': injectSchedule,
    '[地点] 公寓与基础城市场景': injectLocations,
    '[地点] 街角咖啡馆': injectLocations && stageIdx >= 2,
    '[地点] 晚风游乐场': injectLocations && stageIdx >= 3,
  }
}

/**
 * [开场白识别：第 1 号初见开局 / 第 2 号午后手机开局 / 第 3 号周五日程约定测试]
 * 支持按 openingId / greetingIndex / swipeId、开场白正文特征或初始 stat_data 判定当前对局开场白预设，
 * 确保各开场白的初始状态、手机预置消息与日程约定互不污染，且支持第 0 轮切换开场白与回退对齐。
 */
export function detectLinweiOpeningPreset({ openingId, greetingIndex, swipeId, text, rawText, statData } = {}) {
  const normalizedOpeningId = String(openingId || '').trim()
  if (normalizedOpeningId === 'alternate:0') return OPENING_PRESET_AFTERNOON_PHONE
  if (normalizedOpeningId === 'alternate:1') return OPENING_PRESET_FRIDAY_SCHEDULE
  if (normalizedOpeningId === 'primary') return OPENING_PRESET_DEFAULT

  const idx = Number.isInteger(greetingIndex) ? greetingIndex : Number.isInteger(swipeId) ? swipeId : null
  if (idx === 1) return OPENING_PRESET_AFTERNOON_PHONE
  if (idx === 2) return OPENING_PRESET_FRIDAY_SCHEDULE
  if (idx === 0) return OPENING_PRESET_DEFAULT

  const src = String(rawText || text || '')
  if (src.trim()) {
    const hasDay4Afternoon = /(?:合租(?:已是)?第四天|第四天|第\s*4\s*天|周四下午|14:30)/.test(src)
    const hasOffice = /(?:公司工位|工位|写字楼|公司)/.test(src)
    const hasPhone = /(?:手机|微信|屏幕)/.test(src)
    if (hasDay4Afternoon && hasOffice && hasPhone) {
      return OPENING_PRESET_AFTERNOON_PHONE
    }
    const hasDay5Friday = /(?:第五天|第\s*5\s*天|周五|11:35|十一点三十五)/.test(src)
    const hasFridayScheduleScene = /(?:午饭|客厅|江边)/.test(src)
    if (hasDay5Friday && hasFridayScheduleScene) {
      return OPENING_PRESET_FRIDAY_SCHEDULE
    }
    return OPENING_PRESET_DEFAULT
  }

  const root =
    statData && typeof statData === 'object' && statData.stat_data && typeof statData.stat_data === 'object'
      ? statData.stat_data
      : statData
  if (
    root &&
    typeof root === 'object' &&
    Number(root?.时空?.累计天数) === 4 &&
    String(root?.时空?.当前时间 || '') === '14:30' &&
    String(root?.时空?.主角位置 || '') === '公司' &&
    String(root?.时空?.林微位置 || '') === '街角咖啡馆' &&
    root?.时空?.是否同处一室 === false
  ) {
    return OPENING_PRESET_AFTERNOON_PHONE
  }
  if (
    root &&
    typeof root === 'object' &&
    Number(root?.时空?.累计天数) === 5 &&
    String(root?.时空?.当前时间 || '') === '11:35' &&
    String(root?.时空?.星期 || '') === '周五'
  ) {
    return OPENING_PRESET_FRIDAY_SCHEDULE
  }

  return OPENING_PRESET_DEFAULT
}

/**
 * [第 2 号备选开场白「午后手机开局」初始 MVU 变量构造器]
 * 以默认 initialVariables 为模板深拷贝，完整保留全部 $meta.limits / classification / visibility，
 * 并将时空、日程、生理周期、关系与门控干净对齐到「第 4 天 · 周四 14:30 · 分处两地（公司 vs 街角咖啡馆）」。
 */
export function buildAfternoonPhoneInitialVariables(baseInitialVariables) {
  const next = structuredClone(baseInitialVariables)
  const day = 4
  const clock = '14:30'
  const cycleDay = computeCycleDay(day)
  const cyclePhase = resolveCyclePhase(cycleDay)
  const cycleSensation = resolveCycleSensation(cycleDay, cyclePhase)

  next.时空.累计天数 = day
  next.时空.星期 = WEEKDAYS[(day - 1) % 7]
  next.时空.当前时间 = clock
  next.时空.本轮经过分钟 = 0
  next.时空.时段 = resolveTimeSlot(clock)
  next.时空.主角位置 = '公司'
  next.时空.林微位置 = '街角咖啡馆'
  next.时空.是否同处一室 = false

  next.日程.今日作息概要 = NORMAL_DAILY_SCHEDULES[0].summary
  next.日程.林微当前去向 = '在街角咖啡馆靠窗写生'
  next.日程.林微在场状态 = '各自独处'
  next.日程.陪伴延后说明 = '无'

  next.生理周期.周期天数 = cycleDay
  next.生理周期.周期阶段 = cyclePhase
  next.生理周期.体感状态 = cycleSensation

  next.关系.好感度 = 22
  next.关系.阶段索引 = 1
  next.关系.关系阶段 = STAGE_CONFIG[1].name
  next.关系.阶段好感上限 = STAGE_CONFIG[1].cap
  next.关系.林微心境 = '放松温和'
  next.关系.当前阶段任务.好感达标 = false
  next.关系.当前阶段任务.破冰谈心 = false
  next.关系.当前阶段任务.咖啡馆偶遇或约会 = false
  next.关系.当前阶段任务.真诚安抚烦恼 = false
  next.关系.当前阶段任务.正式告白回应 = false

  next.记忆与扩展.关键记忆 = [
    '初见合租：第1天12:00在客厅画架旁初次对作息',
    '日常熟络：合租前三天相处顺利，彼此加了微信常随手聊日常',
  ]
  next.记忆与扩展.预留扩展.当前衣着简述 = NORMAL_OUTFITS[1]
  next.记忆与扩展.预留扩展.待办约定 = '无'

  next.系统门控.时空注入计数 = 1
  next.系统门控.应当注入时空 = true
  next.系统门控.距上次时空注入轮数 = 0
  next.系统门控.应当注入日程 = true
  next.系统门控.应当注入地点 = true
  next.系统门控.今日好感已涨 = 0
  next.系统门控.今日好感统计日 = day

  return next
}

/**
 * [第 3 号备选开场白「周五 11:35 · 时空日程约定测试」初始 MVU 变量构造器]
 * 对齐第 5 天・周五 11:35，非经期卵泡期（第 10 天、精力充沛，与周五 14:00 咖啡馆写生完全自洽），
 * 已合租几天、好感度 28（阶段 2「渐渐熟络」），两人在客厅画架旁刚收尾上午画稿与工作，
 * 所有派生字段（星期/时段/生理周期/林微当前去向/在场状态/阶段上限等）均与 DAG 严格自洽。
 */
export function buildFridayScheduleInitialVariables(baseInitialVariables) {
  const next = structuredClone(baseInitialVariables)
  const day = 5
  const clock = '11:35'
  const cycleDay = 10
  const cyclePhase = resolveCyclePhase(cycleDay)
  const cycleSensation = resolveCycleSensation(cycleDay, cyclePhase)
  const isPeriod = cyclePhase === '生理期'
  const scheduleSummary = isPeriod ? PERIOD_DAILY_SCHEDULES[0].summary : NORMAL_DAILY_SCHEDULES[0].summary
  const slotInfo = resolveScheduleSlot(clock, scheduleSummary, isPeriod)

  next.时空.累计天数 = day
  next.时空.星期 = WEEKDAYS[(day - 1) % 7]
  next.时空.当前时间 = clock
  next.时空.本轮经过分钟 = 0
  next.时空.时段 = resolveTimeSlot(clock)
  next.时空.主角位置 = slotInfo.location
  next.时空.林微位置 = slotInfo.location
  next.时空.是否同处一室 = next.时空.主角位置 === next.时空.林微位置

  next.日程.今日作息概要 = scheduleSummary
  next.日程.林微当前去向 = slotInfo.activity
  next.日程.林微在场状态 = resolvePresenceStatus(clock, next.时空.主角位置, next.时空.林微位置)
  next.日程.陪伴延后说明 = '无'

  next.生理周期.周期天数 = cycleDay
  next.生理周期.周期阶段 = cyclePhase
  next.生理周期.体感状态 = cycleSensation

  next.关系.好感度 = 28
  next.关系.阶段索引 = 2
  next.关系.关系阶段 = STAGE_CONFIG[2].name
  next.关系.阶段好感上限 = STAGE_CONFIG[2].cap
  next.关系.林微心境 = '放松温和'
  next.关系.当前阶段任务.好感达标 = false
  next.关系.当前阶段任务.破冰谈心 = false
  next.关系.当前阶段任务.咖啡馆偶遇或约会 = false
  next.关系.当前阶段任务.真诚安抚烦恼 = false
  next.关系.当前阶段任务.正式告白回应 = false

  next.记忆与扩展.关键记忆 = [
    '初见合租：第1天12:00在客厅画架旁初次对作息',
    '渐渐熟络：合租第五天，彼此作息已经合拍，约好中午一起在客厅吃午饭、晚饭后去江边散步',
  ]
  next.记忆与扩展.预留扩展.当前衣着简述 = isPeriod ? PERIOD_OUTFITS[0] : NORMAL_OUTFITS[2]
  next.记忆与扩展.预留扩展.待办约定 = '第5天 12:00 一起在客厅吃午饭；第5天 19:00 晚饭后去江边散步'

  next.系统门控.时空注入计数 = 1
  next.系统门控.应当注入时空 = true
  next.系统门控.距上次时空注入轮数 = 0
  next.系统门控.应当注入日程 = true
  next.系统门控.应当注入地点 = true
  next.系统门控.今日好感已涨 = 0
  next.系统门控.今日好感统计日 = day

  return next
}

const KEY_MEMORY_PATH = '/记忆与扩展/关键记忆'

function isKeyMemoryPath(path) {
  const ptr = normalizePointer(path)
  return ptr === KEY_MEMORY_PATH || ptr.startsWith(`${KEY_MEMORY_PATH}/`)
}

function flattenKeyMemoryValues(value, out = []) {
  if (Array.isArray(value)) {
    for (const item of value) flattenKeyMemoryValues(item, out)
  } else if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed) out.push(trimmed)
  }
  return out
}

function cleanKeyMemoryList(list) {
  const flat = flattenKeyMemoryValues(list)
  const deduped = []
  const seen = new Set()
  for (const item of flat) {
    if (seen.has(item)) continue
    seen.add(item)
    deduped.push(item)
  }
  return deduped.slice(-KEY_MEMORY_MAX_ITEMS)
}

function isSameStringArray(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (typeof a[i] !== 'string' || a[i] !== b[i]) return false
  }
  return true
}

/**
 * [关键记忆数组规范化]
 * 优雅兼容并清洗 LLM 对 /记忆与扩展/关键记忆 的常见误写：
 * - add /stat_data/记忆与扩展/关键记忆/-、add .../2、insert .../2、单字符串 replace、或误套二维数组 [["..."]]；
 * - 统一折叠转换为合法的扁平字符串数组 replace（去重、去空、保留最新 10 条），
 *   彻底避免数组语法细节触发分段回滚或二维数组结构畸变。
 */
export function normalizeKeyMemoryOperations({ state, operations = [] } = {}) {
  if (!Array.isArray(operations) || !operations.some(op => isKeyMemoryPath(op?.path))) {
    return Array.isArray(operations) ? operations : []
  }

  const rawCurrent = state?.记忆与扩展?.关键记忆
  let working = cleanKeyMemoryList(rawCurrent)
  const nonMemoryOps = []
  let insertPos = -1

  for (const op of operations) {
    if (!isKeyMemoryPath(op?.path)) {
      nonMemoryOps.push(op)
      continue
    }
    if (insertPos === -1) insertPos = nonMemoryOps.length
    const ptr = normalizePointer(op.path)
    if (ptr === KEY_MEMORY_PATH) {
      if (op.op === 'remove') {
        working = []
      } else if (op.op === 'replace') {
        if (Array.isArray(op.value)) {
          working = flattenKeyMemoryValues(op.value)
        } else {
          working.push(...flattenKeyMemoryValues(op.value))
        }
      } else {
        working.push(...flattenKeyMemoryValues(op.value))
      }
      continue
    }

    const seg = ptr.slice(KEY_MEMORY_PATH.length + 1).split('/')[0]
    if (op.op === 'remove') {
      if (/^\d+$/.test(seg)) {
        const idx = Number(seg)
        if (idx >= 0 && idx < working.length) working.splice(idx, 1)
      }
      continue
    }

    const items = flattenKeyMemoryValues(op.value)
    if (op.op === 'replace' && /^\d+$/.test(seg)) {
      const idx = Number(seg)
      if (idx >= 0 && idx < working.length) working.splice(idx, 1, ...items)
      else working.push(...items)
    } else if (/^\d+$/.test(seg)) {
      const idx = Math.max(0, Math.min(working.length, Number(seg)))
      working.splice(idx, 0, ...items)
    } else {
      working.push(...items)
    }
  }

  const normalized = cleanKeyMemoryList(working)
  if (!isSameStringArray(rawCurrent, normalized)) {
    nonMemoryOps.splice(insertPos, 0, {
      op: 'replace',
      path: '/stat_data/记忆与扩展/关键记忆',
      value: normalized,
    })
  }
  return nonMemoryOps
}

/**
 * [本轮经过分钟归一化与分段回滚保护]
 * 将 LLM 提交的 /时空/本轮经过分钟（无论 replace / delta / 多条叠加）统一规整为单条合法 replace，
 * 并附带 codeDeltas['/时空/本轮经过分钟'] = 0（向引擎声明该路径允许归零回落而不触发 no-effect）：
 * 1) tick 消费完后归零时，auditMvuSettlement 不会因 0 -> 0 报错；
 * 2) 同批其他字段触发 segmented: true 分段回滚时，本条合法耗时仍留在 kept 中绝不蒸发；
 * 3) 依然从虚拟基线 0 解析并限幅 [0, 720]，杜绝脏存档滚雪球。
 */
export function normalizeElapsedMinutesOperations({ baseline, state, operations = [], toolOperations = [] } = {}) {
  if (!Array.isArray(operations) || !operations.some(op => normalizePointer(op?.path) === '/时空/本轮经过分钟')) {
    return { operations: Array.isArray(operations) ? operations : [], codeDeltas: {} }
  }

  const elapsedOps = operations.filter(op => normalizePointer(op?.path) === '/时空/本轮经过分钟')
  const hasNumericOp = elapsedOps.some(op => op.op !== 'remove' && Number.isFinite(Number(op.value)))
  const nonElapsedOps = []
  let insertPos = -1
  for (const op of operations) {
    if (normalizePointer(op?.path) === '/时空/本轮经过分钟') {
      if (insertPos === -1) insertPos = nonElapsedOps.length
      continue
    }
    nonElapsedOps.push(op)
  }

  if (!hasNumericOp) {
    return { operations: nonElapsedOps, codeDeltas: {} }
  }

  const elapsedMinutes = resolveTurnElapsedMinutes({
    baseline,
    state,
    llmOperations: elapsedOps,
    toolOperations,
  })
  nonElapsedOps.splice(insertPos, 0, {
    op: 'replace',
    path: '/stat_data/时空/本轮经过分钟',
    value: elapsedMinutes,
  })
  return {
    operations: nonElapsedOps,
    codeDeltas: { '/时空/本轮经过分钟': 0 },
  }
}

export function createLinweiMvuController() {
  return {
    name: 'linwei-mvu-controller',
    classification: LINWEI_MVU_CLASSIFICATION,
    derived: LINWEI_MVU_DERIVED,
    foregroundHidden: [...LINWEI_MVU_FOREGROUND_HIDDEN],
    hideAllUpdatesFromForeground: true,
    hideDirectoryFromForeground: true,
    modulate(ctx) {
      const res = modulateAffectionProposal(ctx)
      const memNormalized = normalizeKeyMemoryOperations({
        state: ctx?.state,
        operations: Array.isArray(res?.operations) ? res.operations : [],
      })
      const elapsedNormalized = normalizeElapsedMinutesOperations({
        baseline: ctx?.baseline,
        state: ctx?.state,
        operations: memNormalized,
        toolOperations: ctx?.toolOperations,
      })
      return {
        ...res,
        operations: elapsedNormalized.operations,
        codeDeltas: {
          ...(res?.codeDeltas || {}),
          ...elapsedNormalized.codeDeltas,
        },
      }
    },
    tick(ctx) {
      const set = {}
      const signals = []

      const timeRes = advanceTimeAndDay(ctx)
      set['/时空/当前时间'] = timeRes.nextTime
      set['/时空/本轮经过分钟'] = 0
      if (timeRes.daysAdded > 0) set['/时空/累计天数'] = timeRes.nextDay

      const dailyRes = advanceCycleAndDailyState({
        ...ctx,
        daysAdded: timeRes.daysAdded,
        nextDay: timeRes.nextDay,
        nextTime: timeRes.nextTime,
      })
      Object.assign(set, dailyRes.set)
      signals.push(...dailyRes.signals)

      const stageRes = evaluateStagePromotion({
        state: ctx.state,
        nextLinweiLoc: dailyRes.nextLinweiLoc,
        nextTime: timeRes.nextTime,
        nextDay: timeRes.nextDay,
      })
      Object.assign(set, stageRes.set)
      signals.push(...stageRes.signals)

      return { set, signals }
    },
  }
}
