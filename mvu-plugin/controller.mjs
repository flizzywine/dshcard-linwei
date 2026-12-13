// 《同居女友（林微）》纯文字 MVU 轻量程序控制模块（Single Source of Truth）
// 本文件同时作为运行期插件逻辑与 [mvu_code] 只读世界书条目的唯一源码来源。

export const WEEKDAYS = Object.freeze(['周一', '周二', '周三', '周四', '周五', '周六', '周日'])

export const STAGE_CONFIG = Object.freeze({
  1: { name: '陌生合租', cap: 25, minDayToPromote: 2 },
  2: { name: '渐渐熟络', cap: 55, minDayToPromote: 4 },
  3: { name: '心照不宣', cap: 80, minDayToPromote: 7 },
  4: { name: '正式恋爱', cap: 100, minDayToPromote: null },
})

export const DEFAULT_TURN_MINUTES = 2
export const INITIAL_CYCLE_DAY = 27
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
 * 变量双维度权属声明：
 * - codeOnly（仅程序管理，后台 LLM 完全不可见，越权写入自动剥离）
 * - coManaged（共同管理：LLM 按剧情提议/覆写，程序执行调制与默认推进）
 * - 未列出的变量默认归属仅 LLM 管理
 */
export const LINWEI_MVU_CLASSIFICATION = Object.freeze({
  codeOnly: [
    '/时空/累计天数',
    '/时空/当前时间',
    '/时空/星期',
    '/时空/时段',
    '/时空/是否同处一室',
    '/日程/今日作息概要',
    '/日程/林微当前去向',
    '/日程/林微在场状态',
    '/生理周期/周期天数',
    '/生理周期/周期阶段',
    '/生理周期/体感状态',
    '/关系/阶段索引',
    '/关系/关系阶段',
    '/关系/阶段好感上限',
    '/关系/当前阶段任务/好感达标',
    '/关系/当前阶段任务/咖啡馆偶遇或约会',
    '/系统门控/时空注入计数',
    '/系统门控/应当注入时空',
    '/系统门控/距上次时空注入轮数',
    '/系统门控/应当注入日程',
    '/系统门控/应当注入地点',
  ],
  coManaged: [
    '/关系/好感度',
    '/时空/林微位置',
    '/日程/陪伴延后说明',
    '/记忆与扩展/预留扩展/当前衣着简述',
  ],
})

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

function hasExplicitPath(explicitPaths, targetPath) {
  if (!Array.isArray(explicitPaths) || !explicitPaths.length) return false
  const target = normalizePointer(targetPath)
  return explicitPaths.some(p => normalizePointer(p) === target)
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

/**
 * [时空推进与跨日级联]
 * 由 LLM 提交的 /时空/本轮经过分钟 驱动时钟推进并自动按 24:00 跨日进位；
 * 若本轮 LLM 未修改 本轮经过分钟，则默认推进 +2 分钟（彻底避免 LLM 算 60 进制）。
 */
export function advanceTimeAndDay({ baseline, state, llmOperations, toolOperations }) {
  const baseMinutes = parseClockMinutes(baseline?.时空?.当前时间)
  const touchedElapsed =
    hasOperationOn(llmOperations, '/时空/本轮经过分钟') ||
    hasOperationOn(toolOperations, '/时空/本轮经过分钟')
  const rawElapsed = touchedElapsed ? Number(state?.时空?.本轮经过分钟) : DEFAULT_TURN_MINUTES
  const elapsedMinutes = Number.isFinite(rawElapsed)
    ? Math.max(0, Math.min(720, Math.round(rawElapsed)))
    : DEFAULT_TURN_MINUTES

  const nextTotal = baseMinutes + elapsedMinutes
  const daysAdded = Math.floor(nextTotal / 1440)
  const nextTime = formatClockMinutes(nextTotal)
  const baseDay = Math.max(1, Math.floor(Number(baseline?.时空?.累计天数) || 1))
  const nextDay = baseDay + daysAdded

  return { elapsedMinutes, daysAdded, nextTime, nextDay }
}

/**
 * [时空派生字段重算]
 * 根据累计天数、当前时间、双方位置与在场状态，纯函数派生星期、时段与是否同处一室。
 */
export function deriveTimeSpaceFields(state, presenceStatus) {
  const day = Math.max(1, Math.floor(Number(state?.时空?.累计天数) || 1))
  const weekday = WEEKDAYS[(day - 1) % 7]
  const timeSlot = resolveTimeSlot(state?.时空?.当前时间)

  const heroLoc = String(state?.时空?.主角位置 || '')
  const linweiLoc = String(state?.时空?.林微位置 || '')
  const isTogether = Boolean(heroLoc && heroLoc === linweiLoc && presenceStatus === '同处一室')

  return {
    '/时空/星期': weekday,
    '/时空/时段': timeSlot,
    '/时空/是否同处一室': isTogether,
  }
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

/**
 * [纯程序多维注入门控]
 * 维护 /系统门控/*（codeOnly，后台 LLM 与状态栏均不可见），供 registerWorldbookGate 统一控制前台时空/日程/地点条目的动态开关：
 * 1) 应当注入时空：跨日、跨时段、本轮经过分钟 >= 30、主角或林微位置/在场变化、或距上次注入轮数 >= 5 时放行并递增计数；其余短对话静默；
 * 2) 应当注入日程：跨日、日程段切换或陪伴延后说明变化时放行，其余轮次静默；
 * 3) 应当注入地点：主角/林微地点变化或阶段晋升解锁新地点时放行，其余轮次静默；
 * 4) 兼容旧局兜底：若旧局 stat_data 快照中尚无 系统门控 对象（官方 MVU 严格 schema 禁止凭空新增顶层键），安全跳过写入。
 */
export function evaluateInjectionGates({
  baseline,
  state,
  timeRes,
  dailyRes,
  nextStageIdx,
}) {
  const gateState = state?.系统门控
  if (!gateState || typeof gateState !== 'object' || Array.isArray(gateState)) {
    return {}
  }

  const prevSlot = String(baseline?.时空?.时段 || resolveTimeSlot(baseline?.时空?.当前时间))
  const nextSlot = resolveTimeSlot(timeRes.nextTime)
  const prevHeroLoc = String(baseline?.时空?.主角位置 || '')
  const nextHeroLoc = String(state?.时空?.主角位置 || '')
  const prevLinweiLoc = String(baseline?.时空?.林微位置 || '')
  const curLinweiLoc = String(dailyRes?.nextLinweiLoc || state?.时空?.林微位置 || '')
  const prevPresence = String(
    baseline?.日程?.林微在场状态 || resolvePresenceStatus(baseline?.时空?.当前时间, prevHeroLoc, prevLinweiLoc),
  )
  const nextPresence = resolvePresenceStatus(timeRes.nextTime, nextHeroLoc, curLinweiLoc)

  const prevGap = Math.max(0, Math.floor(Number(baseline?.系统门控?.距上次时空注入轮数 ?? gateState.距上次时空注入轮数) || 0))
  const prevCount = Math.max(0, Math.floor(Number(baseline?.系统门控?.时空注入计数 ?? gateState.时空注入计数) || 0))

  const locationChanged = prevHeroLoc !== nextHeroLoc || prevLinweiLoc !== curLinweiLoc
  const shouldInjectTimeSpace =
    timeRes.daysAdded > 0 ||
    prevSlot !== nextSlot ||
    timeRes.elapsedMinutes >= 30 ||
    locationChanged ||
    prevPresence !== nextPresence ||
    prevGap >= 5

  const prevCycleDay = Math.max(1, Math.min(28, Math.floor(Number(baseline?.生理周期?.周期天数) || 1)))
  const prevSchedSlot = resolveScheduleSlot(baseline?.时空?.当前时间, baseline?.日程?.今日作息概要, prevCycleDay <= 5)
  const nextSchedSlot = resolveScheduleSlot(timeRes.nextTime, dailyRes?.scheduleSummary, dailyRes?.nextCycleDay <= 5)
  const prevDelay = String(baseline?.日程?.陪伴延后说明 || '无').trim() || '无'
  const nextDelay = String(dailyRes?.delayNote || state?.日程?.陪伴延后说明 || '无').trim() || '无'
  const shouldInjectSchedule =
    timeRes.daysAdded > 0 ||
    prevSchedSlot.location !== nextSchedSlot.location ||
    prevSchedSlot.activity !== nextSchedSlot.activity ||
    prevDelay !== nextDelay

  const prevStageIdx = Math.max(1, Math.min(4, Math.floor(Number(baseline?.关系?.阶段索引) || 1)))
  const curStageIdx = Math.max(1, Math.min(4, Math.floor(Number(nextStageIdx || state?.关系?.阶段索引) || 1)))
  const shouldInjectLocations = locationChanged || curStageIdx !== prevStageIdx

  return {
    '/系统门控/应当注入时空': shouldInjectTimeSpace,
    ...(shouldInjectTimeSpace
      ? {
          '/系统门控/时空注入计数': prevCount + 1,
          '/系统门控/距上次时空注入轮数': 0,
        }
      : {
          '/系统门控/距上次时空注入轮数': prevGap + 1,
        }),
    '/系统门控/应当注入日程': shouldInjectSchedule,
    '/系统门控/应当注入地点': shouldInjectLocations,
  }
}

/**
 * [生理周期与每日作息跨日推进]
 * 跨日时按 (prev % 28) + 1 推进周期天数，并用 seededRandom('daily-schedule') / ('daily-outfit')
 * 确定性生成次日作息与穿搭；生理期（第 1~5 天）自动过滤外出写生改为室内休息，并切换保暖居家穿搭。
 */
export function advanceCycleAndDailyState({
  baseline,
  state,
  daysAdded,
  nextTime,
  llmOperations,
  toolOperations,
  seededRandom,
}) {
  const set = {}
  const signals = []
  const baseCycleDay = Math.max(1, Math.min(28, Math.floor(Number(baseline?.生理周期?.周期天数) || 1)))
  const nextCycleDay = daysAdded > 0 ? ((baseCycleDay - 1 + daysAdded) % 28) + 1 : baseCycleDay
  const isPeriod = nextCycleDay <= 5

  let scheduleSummary = String(state?.日程?.今日作息概要 || NORMAL_DAILY_SCHEDULES[0].summary)

  if (daysAdded > 0) {
    set['/生理周期/周期天数'] = nextCycleDay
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

    const cycleTag = isPeriod ? '（生理期，下午改为室内休息）' : nextCycleDay >= 25 ? '（经前敏感）' : ''
    signals.push(`跨日进入第 ${Math.max(1, Number(baseline?.时空?.累计天数 || 1) + daysAdded)} 天${cycleTag}`)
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
    if (isPeriod || summary.includes('捂暖水袋小憩')) {
      return { location: '林微卧室', activity: '因生理期在卧室捂暖水袋小憩' }
    }
    if (summary.includes('裹针织毯')) {
      return { location: '客厅沙发', activity: '因生理期在客厅沙发裹毯休息' }
    }
    if (summary.includes('街区商店')) {
      return { location: '街区商店', activity: '在街区商店采买画材与日用品' }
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
 * [生理周期与日程派生重算]
 * 1) 由 /时空/累计天数 联动推算 /生理周期/周期天数（以第 1 天 = 周期第 27 天为基准按 28 天循环）；
 *    若本轮（如 /force）显式修改了 /生理周期/周期天数，则优先保留显式值；
 * 2) 根据最终生效的周期天数派生 5 阶段与体感文案；
 * 3) 根据当前时间、双方位置与陪伴延后说明派生在场状态与当前去向。
 */
export function deriveCycleAndScheduleFields(state, { baseline, explicitPaths } = {}) {
  const rawStateCycleDay = Number(state?.生理周期?.周期天数)
  const stateCycleDay = Number.isFinite(rawStateCycleDay)
    ? Math.max(1, Math.min(28, Math.floor(rawStateCycleDay)))
    : null
  const baseDay = Math.max(1, Math.floor(Number(baseline?.时空?.累计天数) || 1))
  const stateDay = Math.max(1, Math.floor(Number(state?.时空?.累计天数) || 1))
  const dayDelta = baseline ? stateDay - baseDay : 0
  const baseCycleDay = Number.isFinite(Number(baseline?.生理周期?.周期天数))
    ? Math.max(1, Math.min(28, Math.floor(Number(baseline.生理周期.周期天数))))
    : ((((INITIAL_CYCLE_DAY - 1 + (baseDay - 1)) % 28) + 28) % 28) + 1
  const cycleDayExplicit =
    hasExplicitPath(explicitPaths, '/生理周期/周期天数') ||
    Boolean(baseline && stateCycleDay !== null && stateCycleDay !== baseCycleDay)

  let cycleDay
  if (cycleDayExplicit && stateCycleDay !== null) {
    cycleDay = stateCycleDay
  } else if (baseline && dayDelta !== 0) {
    cycleDay = ((((baseCycleDay - 1 + dayDelta) % 28) + 28) % 28) + 1
  } else if (stateCycleDay !== null) {
    cycleDay = stateCycleDay
  } else {
    cycleDay = ((((INITIAL_CYCLE_DAY - 1 + (stateDay - 1)) % 28) + 28) % 28) + 1
  }

  let phase = '黄体期'
  if (cycleDay <= 5) phase = '生理期'
  else if (cycleDay <= 13) phase = '卵泡期'
  else if (cycleDay <= 16) phase = '排卵期'
  else if (cycleDay >= 25) phase = '经前敏感'

  const sensation =
    phase === '生理期'
      ? '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
      : phase === '经前敏感'
        ? '情绪略微脆弱，更需要温柔倾听'
        : '平稳'

  const clockText = String(state?.时空?.当前时间 || '12:00')
  const minutes = parseClockMinutes(clockText)
  const heroLoc = String(state?.时空?.主角位置 || '')
  const linweiLoc = String(state?.时空?.林微位置 || '')
  const delayNote = String(state?.日程?.陪伴延后说明 || '无').trim()

  let presenceStatus = heroLoc && heroLoc === linweiLoc ? '同处一室' : '各自独处'
  if (linweiLoc === '浴室' && minutes >= 21 * 60 + 45 && minutes < 22 * 60 + 20) {
    presenceStatus = '洗浴中'
  } else if (linweiLoc === '林微卧室' && (minutes >= 22 * 60 + 20 || minutes < 7 * 60)) {
    presenceStatus = '已入睡'
  }

  const slot = resolveScheduleSlot(clockText, state?.日程?.今日作息概要, phase === '生理期')
  let currentActivity = slot.activity
  if (presenceStatus === '洗浴中') {
    currentActivity = '正在浴室洗热水澡'
  } else if (presenceStatus === '已入睡') {
    currentActivity = '已在卧室休息入睡'
  } else if (delayNote && delayNote !== '无') {
    currentActivity = `在${linweiLoc}陪伴陈言（${delayNote}）`
  } else if (linweiLoc && linweiLoc !== slot.location) {
    currentActivity = `在${linweiLoc}活动`
  }

  return {
    cycleDay,
    presenceStatus,
    set: {
      ...(!cycleDayExplicit ? { '/生理周期/周期天数': cycleDay } : {}),
      '/生理周期/周期阶段': phase,
      '/生理周期/体感状态': sensation,
      '/日程/林微在场状态': presenceStatus,
      '/日程/林微当前去向': currentActivity,
    },
  }
}

/**
 * [好感度生理期关怀倍率与动态阶段封顶]
 * 拦截 LLM 提交的 /关系/好感度 提议：
 * 1) 先将原始单轮增量收束在 [-8, +8]；
 * 2) 生理期（或经前敏感）出现递热茶/温柔安抚等正向关怀时触发 ×2 倍率；
 * 3) 按当前阶段好感上限（25 / 55 / 80 / 100）动态封顶，彻底杜绝跨阶段溢出。
 */
export function modulateAffectionProposal({ state, llmOperations, storyText }) {
  const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(state?.关系?.阶段索引) || 1)))
  const stageInfo = STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]
  const cap = Number.isFinite(Number(state?.关系?.阶段好感上限))
    ? Math.min(stageInfo.cap, Number(state.关系.阶段好感上限))
    : stageInfo.cap
  const current = Math.max(0, Math.round(Number(state?.关系?.好感度) || 0))
  const cyclePhase = String(state?.生理周期?.周期阶段 || '')
  const hasCareContext = CARE_KEYWORDS_RE.test(String(storyText || ''))

  const modulated = []
  const signals = []
  const nextOps = llmOperations.map(op => {
    if (normalizePointer(op?.path) !== '/关系/好感度') return op
    let rawDelta = 0
    if (op.op === 'delta' && typeof op.value === 'number' && Number.isFinite(op.value)) {
      rawDelta = op.value
    } else if (op.op === 'replace' && typeof op.value === 'number' && Number.isFinite(op.value)) {
      rawDelta = op.value - current
    } else {
      return op
    }

    const clampedDelta = Math.max(-8, Math.min(8, Math.round(rawDelta)))
    const multiplier =
      clampedDelta > 0 && (cyclePhase === '生理期' || cyclePhase === '经前敏感') && hasCareContext ? 2 : 1
    const adjustedDelta = clampedDelta * multiplier
    const nextValue = Math.max(0, Math.min(cap, current + adjustedDelta))

    if (multiplier > 1) {
      signals.push(`${cyclePhase}贴心关怀触发好感 ×${multiplier}`)
    }
    if (current + adjustedDelta > cap) {
      signals.push(`好感度已达当前阶段上限 ${cap}（需完成阶段任务后晋升）`)
    }
    modulated.push({
      path: '/stat_data/关系/好感度',
      proposedDelta: rawDelta,
      multiplier,
      cap,
      before: current,
      after: nextValue,
    })
    return { op: 'replace', path: op.path, value: nextValue }
  })

  return { operations: nextOps, modulated, signals }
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
 * [关系派生字段重算]
 * 根据阶段索引同步关系阶段名称与阶段好感上限（25/55/80/100），并重算好感达标状态。
 */
export function deriveRelationshipFields(state) {
  const stageIdx = Math.max(1, Math.min(4, Math.floor(Number(state?.关系?.阶段索引) || 1)))
  const stageInfo = STAGE_CONFIG[stageIdx] || STAGE_CONFIG[1]
  const affection = Math.round(Number(state?.关系?.好感度) || 0)
  return {
    '/关系/关系阶段': stageInfo.name,
    '/关系/阶段好感上限': stageInfo.cap,
    '/关系/当前阶段任务/好感达标': affection >= stageInfo.cap,
  }
}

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

export function createLinweiMvuController() {
  return {
    name: 'linwei-mvu-controller',
    classification: LINWEI_MVU_CLASSIFICATION,
    modulate(ctx) {
      return modulateAffectionProposal(ctx)
    },
    tick(ctx) {
      const set = {}
      const signals = []

      const timeRes = advanceTimeAndDay(ctx)
      set['/时空/当前时间'] = timeRes.nextTime
      if (timeRes.daysAdded > 0) set['/时空/累计天数'] = timeRes.nextDay

      const dailyRes = advanceCycleAndDailyState({
        ...ctx,
        daysAdded: timeRes.daysAdded,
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

      const gateSet = evaluateInjectionGates({
        baseline: ctx.baseline,
        state: ctx.state,
        timeRes,
        dailyRes,
        nextStageIdx: stageRes.set['/关系/阶段索引'] || ctx.state?.关系?.阶段索引,
      })
      Object.assign(set, gateSet)

      return { set, signals }
    },
    derive(ctx) {
      const cycleAndSched = deriveCycleAndScheduleFields(ctx.state, {
        baseline: ctx.baseline,
        explicitPaths: ctx.explicitPaths,
      })
      const timeSpace = deriveTimeSpaceFields(ctx.state, cycleAndSched.presenceStatus)
      const relationship = deriveRelationshipFields(ctx.state)
      const set = {
        ...timeSpace,
        ...cycleAndSched.set,
        ...relationship,
      }
      if (ctx.forceBypass) {
        const baseDay = Math.max(1, Math.floor(Number(ctx.baseline?.时空?.累计天数) || 1))
        const nextDay = Math.max(1, Math.floor(Number(ctx.state?.时空?.累计天数) || 1))
        const gateSet = evaluateInjectionGates({
          baseline: ctx.baseline,
          state: ctx.state,
          timeRes: {
            daysAdded: Math.abs(nextDay - baseDay),
            elapsedMinutes: 0,
            nextTime: String(ctx.state?.时空?.当前时间 || '12:00'),
            nextDay,
          },
          dailyRes: {
            nextCycleDay: cycleAndSched.cycleDay,
            nextLinweiLoc: String(ctx.state?.时空?.林微位置 || ''),
            delayNote: String(ctx.state?.日程?.陪伴延后说明 || '无'),
            scheduleSummary: String(ctx.state?.日程?.今日作息概要 || ''),
          },
          nextStageIdx: ctx.state?.关系?.阶段索引,
        })
        Object.assign(set, gateSet)
      }
      return { set }
    },
  }
}
