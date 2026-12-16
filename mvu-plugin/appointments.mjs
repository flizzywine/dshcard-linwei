// 《同居女友（林微）》统一日程与约定时间轴引擎（三层日程流：routine 底稿 + plan 动态计划 + appointment 双方约定）
// - 统一时间轴文档：每条事项包含 id / kind & source('appointment' | 'plan' | 'routine') / day / time / title / location / status；
// - 三层优先级与冲突让位（同日 <= 90 分钟）：appointment（最高）压制同窗口 plan 与 routine；plan（中）压制同窗口 routine；高优先级取消后低优先级底稿可自然回补，显式取消的条目绝不复活；
// - 程序自动按工作日（周一~周五）与周末（周六~周日）幂等预铺「今天 + 明天（nowDay 与 nowDay + 1）」routine 底稿，后台结算 Agent 按未来 36h 活剧情水位低频预填 plan，并支持对三类事项完整 CRUD；
// - 前台正文 Agent 仅注册轻量只读查询工具 schedule_read（按需查今日/未来日程，不塞满常驻上下文）；
// - 使用 tavern.publishOutput / readOutput 严格绑定 (turn, textVersion) 时间线，确保回退、重生成、切换版本 100% 同步还原；
// - 前台 turnSection 采用跨天连续流前瞻注入策略：从去冲突后的活跃流按 (day, time) 升序取接下来最近的 2 项有效待办，若最近第 1 条未完成约定不在其中则额外追加（每次最多 2~3 条；plan 与 routine 属于软计划，超时 >90m 自动淡出且不标红）；
// - 通过 publishState('appointments') 与 appointments:state RPC 实时同步到状态栏「📅 日程与约定」清单。

import {
  WEEKDAYS,
  parseClockMinutes,
  OPENING_PRESET_DEFAULT,
  OPENING_PRESET_AFTERNOON_PHONE,
  OPENING_PRESET_FRIDAY_SCHEDULE,
} from './controller.mjs'
import {
  normalizeClockTime,
  normalizeTextVersion,
  readGameTimeInfo,
  resolveActiveTurn,
  recordSnapshotInArchive,
  findSnapshotInArchive,
  createTimelineStore,
} from './timeline-store.mjs'

export { normalizeClockTime }

export const APPOINTMENTS_PLUGIN_NAME = 'linwei-mvu-controller'
export const APPOINTMENTS_OUTPUT_NAME = 'appointments'
export const APPOINTMENTS_STATE_CHANNEL = 'appointments'
export const APPOINTMENTS_MAX_ITEMS = 80
export const APPOINTMENT_APPROACHING_MINUTES = 30
export const APPOINTMENT_DUE_GRACE_MINUTES = 60
export const SOFT_PLAN_FADE_OUT_MINUTES = 90
export const ROUTINE_FADE_OUT_MINUTES = SOFT_PLAN_FADE_OUT_MINUTES
export const APPOINTMENT_FADE_OUT_MINUTES = 240
export const SCHEDULE_CONFLICT_WINDOW_MINUTES = 90
export const ROUTINE_OVERLAP_MINUTES = SCHEDULE_CONFLICT_WINDOW_MINUTES
export const PLAN_PREFILL_WINDOW_HOURS = 36
export const PLAN_PREFILL_WINDOW_MINUTES = PLAN_PREFILL_WINDOW_HOURS * 60
export const TURN_REMINDER_LOOKAHEAD_LIMIT = 2
export const ROUTINE_LOOKAHEAD_DAYS = 1

export const SCHEDULE_SOURCE_ROUTINE = 'routine'
export const SCHEDULE_SOURCE_PLAN = 'plan'
export const SCHEDULE_SOURCE_APPOINTMENT = 'appointment'
export const SCHEDULE_KIND_ROUTINE = SCHEDULE_SOURCE_ROUTINE
export const SCHEDULE_KIND_PLAN = SCHEDULE_SOURCE_PLAN
export const SCHEDULE_KIND_APPOINTMENT = SCHEDULE_SOURCE_APPOINTMENT

const SCHEDULE_KIND_PRIORITY = Object.freeze({
  [SCHEDULE_SOURCE_APPOINTMENT]: 3,
  [SCHEDULE_SOURCE_PLAN]: 2,
  [SCHEDULE_SOURCE_ROUTINE]: 1,
})

export const WEEKDAY_ROUTINE_TEMPLATES = Object.freeze([
  { key: 'cafe', time: '14:00', title: '街角咖啡馆写生', location: '街角咖啡馆' },
  { key: 'dinner', time: '18:30', title: '开放厨房做晚饭', location: '开放厨房' },
  { key: 'night_draw', time: '21:00', title: '客厅画架收尾插画稿', location: '客厅画架' },
])

export const WEEKEND_ROUTINE_TEMPLATES = Object.freeze([
  { key: 'market', time: '10:00', title: '街区商店采买早午餐食材', location: '街区商店' },
  { key: 'sketch', time: '14:30', title: '街角咖啡馆午后采风写生', location: '街角咖啡馆' },
  { key: 'dinner', time: '18:30', title: '开放厨房做晚饭', location: '开放厨房' },
])

export const DEPRECATED_ROUTINE_KEYS = Object.freeze(['sleep', 'bath', 'draw', 'lunch', 'morning', 'art'])
export const DEPRECATED_ROUTINE_TITLES = Object.freeze([
  '睡觉',
  '洗澡',
  '画稿',
  '午饭',
  '睡懒觉/早餐',
  '简单午饭',
  '逛展/画画',
])

function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function toTotalMinutes(day, clockText) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1))
  const clockMins = parseClockMinutes(clockText)
  return (normalizedDay - 1) * 1440 + clockMins
}

export function getWeekdayForDay(day) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1))
  return WEEKDAYS[(normalizedDay - 1) % 7]
}

export function isWeekendDay(day) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1))
  return (normalizedDay - 1) % 7 >= 5
}

export function getRoutineTemplatesForDay(day) {
  return isWeekendDay(day) ? WEEKEND_ROUTINE_TEMPLATES : WEEKDAY_ROUTINE_TEMPLATES
}

function normalizeSource(rawSource, id = '') {
  if (
    rawSource === SCHEDULE_SOURCE_ROUTINE ||
    rawSource === SCHEDULE_SOURCE_PLAN ||
    rawSource === SCHEDULE_SOURCE_APPOINTMENT
  ) {
    return rawSource
  }
  const strId = String(id || '')
  if (strId.startsWith('rt_')) return SCHEDULE_SOURCE_ROUTINE
  if (strId.startsWith('pln_')) return SCHEDULE_SOURCE_PLAN
  return SCHEDULE_SOURCE_APPOINTMENT
}

export function getScheduleKind(item) {
  return normalizeSource(item?.kind ?? item?.source, item?.id)
}

export function isSoftScheduleKind(kindOrItem) {
  const kind = typeof kindOrItem === 'string' ? normalizeSource(kindOrItem) : getScheduleKind(kindOrItem)
  return kind === SCHEDULE_SOURCE_ROUTINE || kind === SCHEDULE_SOURCE_PLAN
}

function formatScheduleKindLabel(kindOrItem) {
  const kind = typeof kindOrItem === 'string' ? normalizeSource(kindOrItem) : getScheduleKind(kindOrItem)
  if (kind === SCHEDULE_SOURCE_ROUTINE) return '日常'
  if (kind === SCHEDULE_SOURCE_PLAN) return '计划'
  return '约定'
}

function inferRoutineDayFromKeyOrId(routineKey, id) {
  const keyMatch = /^(\d+):/.exec(String(routineKey || ''))
  if (keyMatch) return Math.max(1, Number(keyMatch[1]))
  const idMatch = /^rt_d(\d+)_/.exec(String(id || ''))
  if (idMatch) return Math.max(1, Number(idMatch[1]))
  return null
}

/**
 * 向后兼容判断：识别旧存档中残留的已废弃 routine 节点（如旧版睡觉、洗澡、午饭、画稿、睡懒觉/早餐、逛展/画画等）。
 * 仅匹配 routine，绝不误伤玩家/AI 主动创建的自定义 appointment。
 */
export function isDeprecatedRoutine(item) {
  if (!item || typeof item !== 'object') return false
  const source = normalizeSource(item.source, item.id)
  if (source !== SCHEDULE_SOURCE_ROUTINE) return false
  const routineKey = String(item.routineKey || '').trim()
  const id = String(item.id || '').trim()
  const title = cleanText(item.title, 80)
  const keySuffix = routineKey.includes(':') ? routineKey.slice(routineKey.lastIndexOf(':') + 1) : ''
  const idMatch = /^rt_d\d+_(.+)$/.exec(id)
  const idSuffix = idMatch ? idMatch[1] : ''
  return (
    DEPRECATED_ROUTINE_KEYS.includes(keySuffix) ||
    DEPRECATED_ROUTINE_KEYS.includes(idSuffix) ||
    DEPRECATED_ROUTINE_TITLES.includes(title)
  )
}

export const isDeprecatedSleepRoutine = isDeprecatedRoutine

export function createInitialAppointmentsState(openingPreset = OPENING_PRESET_DEFAULT) {
  const base = {
    version: 2,
    nextSeq: 1,
    seededDays: [],
    items: [],
  }

  if (openingPreset === OPENING_PRESET_FRIDAY_SCHEDULE) {
    return ensureRoutineWindow(base, 5, { nowClock: '11:35', completeBeforeClock: true }).state
  }

  return base
}

export function sanitizeAppointmentsState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialAppointmentsState()
  const rawItems = Array.isArray(raw.items) ? raw.items : []
  const items = []
  let maxSeq = 0
  const seenIds = new Set()
  const seededDaysSet = new Set()

  if (Array.isArray(raw.seededDays)) {
    for (const d of raw.seededDays) {
      const n = Math.floor(Number(d))
      if (Number.isFinite(n) && n >= 1) seededDaysSet.add(n)
    }
  }

  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i]
    if (!item || typeof item !== 'object') continue
    const title = cleanText(item.title, 80)
    const time = normalizeClockTime(item.time)
    const day = Math.floor(Number(item.day))
    if (!title || !time || !Number.isFinite(day) || day < 1) continue

    let id = cleanText(item.id, 40)
    const seqMatch = /^(?:apt|pln)_(\d+)$/.exec(id)
    if (seqMatch) {
      maxSeq = Math.max(maxSeq, Number(seqMatch[1]))
    }
    const rawKind = normalizeSource(item.kind ?? item.source, id)
    if (!id || seenIds.has(id)) {
      maxSeq += 1
      id = `${rawKind === SCHEDULE_SOURCE_PLAN ? 'pln' : 'apt'}_${maxSeq}`
    }
    seenIds.add(id)

    const source = normalizeSource(item.kind ?? item.source, id)
    const routineKey = source === SCHEDULE_SOURCE_ROUTINE ? cleanText(item.routineKey, 40) : ''
    if (source === SCHEDULE_SOURCE_ROUTINE) {
      const inferredDay = inferRoutineDayFromKeyOrId(routineKey, id)
      if (inferredDay) seededDaysSet.add(inferredDay)
      if (isDeprecatedRoutine({ id, source, routineKey, title })) continue
    }

    const rawStatus = String(item.status || '').trim().toLowerCase()
    const status =
      rawStatus === 'completed'
        ? 'completed'
        : rawStatus === 'cancelled' || rawStatus === 'canceled'
          ? 'cancelled'
          : 'pending'
    items.push({
      id,
      source,
      kind: source,
      routineKey,
      day,
      time,
      title,
      location: cleanText(item.location, 40),
      status,
      createdDay: Math.max(1, Math.floor(Number(item.createdDay) || day)),
      createdTime: normalizeClockTime(item.createdTime) || '12:00',
      updatedAt: cleanText(item.updatedAt, 40) || '2026-01-01T00:00:00.000Z',
    })
  }

  const pending = items.filter(x => x.status === 'pending')
  const archived = items.filter(x => x.status !== 'pending')
  const keepArchived = Math.max(0, APPOINTMENTS_MAX_ITEMS - pending.length)
  const trimmed = [...pending.slice(-APPOINTMENTS_MAX_ITEMS), ...archived.slice(-keepArchived)]

  const rawNextSeq = Math.floor(Number(raw.nextSeq) || 1)
  const nextSeq = Math.max(1, rawNextSeq, maxSeq + 1)

  return {
    version: 2,
    nextSeq,
    seededDays: [...seededDaysSet].sort((a, b) => a - b),
    items: trimmed,
  }
}

/**
 * [日常日程幂等铺设器]
 * 按目标游戏天数（区分工作日周一~周五与周末周六~周日）自动生成当天默认日常条目。
 * 幂等保证：若该天已铺设过（位于 seededDays）或对应 routineKey/id 已存在（哪怕被改期、完成或取消），绝不覆盖或复活。
 */
export function ensureDailyRoutines(
  currentState,
  day,
  { nowClock = null, completeBeforeClock = false } = {},
) {
  const state = sanitizeAppointmentsState(currentState)
  const targetDay = Math.max(1, Math.floor(Number(day) || 1))
  if (state.seededDays.includes(targetDay)) {
    return { state, added: [] }
  }

  const templates = getRoutineTemplatesForDay(targetDay)
  const existingIds = new Set(state.items.map(item => item.id))
  const existingRoutineKeys = new Set(state.items.map(item => item.routineKey).filter(Boolean))
  const nowMins = completeBeforeClock && nowClock ? parseClockMinutes(nowClock) : null
  const createdAt = '2026-01-01T00:00:00.000Z'
  const added = []

  for (const tpl of templates) {
    const id = `rt_d${targetDay}_${tpl.key}`
    const routineKey = `${targetDay}:${tpl.key}`
    if (existingIds.has(id) || existingRoutineKeys.has(routineKey)) continue
    const status =
      nowMins !== null && parseClockMinutes(tpl.time) < nowMins ? 'completed' : 'pending'
    added.push({
      id,
      source: SCHEDULE_SOURCE_ROUTINE,
      kind: SCHEDULE_SOURCE_ROUTINE,
      routineKey,
      day: targetDay,
      time: tpl.time,
      title: tpl.title,
      location: tpl.location || '',
      status,
      createdDay: targetDay,
      createdTime: '00:00',
      updatedAt: createdAt,
    })
  }

  const nextState = sanitizeAppointmentsState({
    ...state,
    seededDays: [...state.seededDays, targetDay],
    items: [...state.items, ...added],
  })
  return { state: nextState, added }
}

/**
 * [跨天连续流预铺器（今天 + 明天）]
 * 默认幂等预铺 nowDay 与 nowDay + 1 的剧情节点，让日常节点与自定义约定按 (day, time) 排成一条跨天连续流；
 * 当今天剩余节点走完后，前瞻自然顺接到明天的下一个剧情节点，不再断流。
 */
export function ensureRoutineWindow(
  currentState,
  nowDay,
  { lookaheadDays = ROUTINE_LOOKAHEAD_DAYS, nowClock = null, completeBeforeClock = false } = {},
) {
  const baseDay = Math.max(1, Math.floor(Number(nowDay) || 1))
  const extraDays = Math.max(0, Math.floor(Number(lookaheadDays) || 0))
  let state = sanitizeAppointmentsState(currentState)
  const added = []

  for (let offset = 0; offset <= extraDays; offset += 1) {
    const res = ensureDailyRoutines(
      state,
      baseDay + offset,
      offset === 0 ? { nowClock, completeBeforeClock } : {},
    )
    state = res.state
    if (res.added.length) added.push(...res.added)
  }

  return { state, added }
}

export function sortAppointmentsChronologically(items = []) {
  return [...items].sort((a, b) => {
    const d = (Number(a.day) || 1) - (Number(b.day) || 1)
    if (d !== 0) return d
    const t = parseClockMinutes(a.time) - parseClockMinutes(b.time)
    if (t !== 0) return t
    // 同时间点按优先级排：appointment > plan > routine
    const prioDiff = (SCHEDULE_KIND_PRIORITY[getScheduleKind(b)] || 0) - (SCHEDULE_KIND_PRIORITY[getScheduleKind(a)] || 0)
    if (prioDiff !== 0) return prioDiff
    return String(a.id || '').localeCompare(String(b.id || ''))
  })
}

export function extractAppointmentsNowContext(variablesOrStatData) {
  return readGameTimeInfo(variablesOrStatData)
}

function findConflictInWindow(item, candidates = []) {
  if (!item) return null
  const targetTotal = toTotalMinutes(item.day, item.time)
  return (
    candidates.find(
      other =>
        other &&
        other.id !== item.id &&
        other.day === item.day &&
        Math.abs(toTotalMinutes(other.day, other.time) - targetTotal) <= SCHEDULE_CONFLICT_WINDOW_MINUTES,
    ) || null
  )
}

/**
 * 判断某条低优先级事项（routine / plan）是否与同日相近时间点（<= 90 分钟）的更高优先级待办冲突。
 * - appointment（最高）压制同窗口 plan 与 routine；
 * - plan（中）压制同窗口 routine；
 * - 高优先级取消/完成/淡出后，低优先级自动回补。
 */
export function findOverlappingAppointmentForRoutine(routineItem, allItems = [], nowDay = null, nowClock = null) {
  if (!routineItem) return null
  const itemKind = getScheduleKind(routineItem)
  const itemPriority = SCHEDULE_KIND_PRIORITY[itemKind] || 0
  if (itemPriority >= SCHEDULE_KIND_PRIORITY[SCHEDULE_SOURCE_APPOINTMENT]) return null
  const rtTotal = toTotalMinutes(routineItem.day, routineItem.time)
  return (
    allItems.find(other => {
      if (!other || other.id === routineItem.id) return false
      const otherPriority = SCHEDULE_KIND_PRIORITY[getScheduleKind(other)] || 0
      if (otherPriority <= itemPriority) return false
      const isOtherActive =
        nowDay !== null && nowClock !== null
          ? isActivePendingAppointment(other, nowDay, nowClock)
          : other.status === 'pending'
      if (!isOtherActive) return false
      return (
        other.day === routineItem.day &&
        Math.abs(toTotalMinutes(other.day, other.time) - rtTotal) <= SCHEDULE_CONFLICT_WINDOW_MINUTES
      )
    }) || null
  )
}

/**
 * [三层日程流冲突让位解析器]
 * 输入全部事项与当前游戏时间，输出按 (day, time) 升序排列的「当前活跃且未被高优先级让位」待办流：
 * 1) 活跃 appointment 全部保留，并让同日 <= 90 分钟内的 plan 与 routine 自动让位；
 * 2) 未被 appointment 压制的活跃 plan 全部保留，并让同日 <= 90 分钟内的 routine 自动让位；
 * 3) 未被 appointment / 活跃 plan 压制的活跃 routine 保留兜底。
 */
export function resolveActiveScheduleStream(items = [], nowDay, nowClock) {
  const active = (Array.isArray(items) ? items : []).filter(item =>
    isActivePendingAppointment(item, nowDay, nowClock),
  )
  const activeAppointments = active.filter(item => getScheduleKind(item) === SCHEDULE_SOURCE_APPOINTMENT)
  const activePlans = active.filter(
    item => getScheduleKind(item) === SCHEDULE_SOURCE_PLAN && !findConflictInWindow(item, activeAppointments),
  )
  const activeRoutines = active.filter(
    item =>
      getScheduleKind(item) === SCHEDULE_SOURCE_ROUTINE &&
      !findConflictInWindow(item, activeAppointments) &&
      !findConflictInWindow(item, activePlans),
  )
  return sortAppointmentsChronologically([...activeAppointments, ...activePlans, ...activeRoutines])
}

/**
 * [日程/约定时间差评估]
 * 计算目标时间与当前游戏时间的分钟差（diff = targetTotalMin - nowTotalMin）：
 * - completed -> 已完成；cancelled -> 已取消；
 * - plan 与 routine 均属于软计划：-90 <= diff <= 0 为「已到点」（不标红催促），超时超过 90 分钟（diff < -90）自动淡出（status: 'faded', faded: true）；
 * - appointment：待办（diff > 30）、即将到点（0 < diff <= 30）、已到点（-60 <= diff <= 0）、同日超时 4 小时内标红「已超时」（-240 <= diff < -60），超 4 小时或跨天自动归档为「已错过」（status: 'missed', faded: true）。
 */
export function evaluateAppointmentTiming(item, nowDay, nowClock) {
  const itemDay = Math.max(1, Math.floor(Number(item?.day) || 1))
  const curDay = Math.max(1, Math.floor(Number(nowDay) || 1))
  const targetTotal = toTotalMinutes(itemDay, item?.time)
  const nowTotal = toTotalMinutes(curDay, nowClock)
  const diff = targetTotal - nowTotal

  if (isDeprecatedRoutine(item)) {
    return { status: 'cancelled', diffMinutes: diff, label: '已取消', faded: true }
  }
  if (item?.status === 'completed') {
    return { status: 'completed', diffMinutes: diff, label: '已完成', faded: false }
  }
  if (item?.status === 'cancelled' || item?.status === 'canceled') {
    return { status: 'cancelled', diffMinutes: diff, label: '已取消', faded: true }
  }
  const softPlan = isSoftScheduleKind(item)
  if (!softPlan && (itemDay < curDay || diff < -APPOINTMENT_FADE_OUT_MINUTES)) {
    return { status: 'missed', diffMinutes: diff, label: '已错过', faded: true }
  }
  if (softPlan && diff < -SOFT_PLAN_FADE_OUT_MINUTES) {
    return { status: 'faded', diffMinutes: diff, label: '已过时', faded: true }
  }
  if (diff > APPOINTMENT_APPROACHING_MINUTES) {
    return { status: 'upcoming', diffMinutes: diff, label: '待办', faded: false }
  }
  if (diff > 0) {
    return { status: 'approaching', diffMinutes: diff, label: '即将到点', faded: false }
  }
  if (softPlan || diff >= -APPOINTMENT_DUE_GRACE_MINUTES) {
    return { status: 'due', diffMinutes: diff, label: '已到点', faded: false }
  }
  return { status: 'overdue', diffMinutes: diff, label: '已超时', faded: false }
}

/**
 * [活剧情水位计算（未来 36 小时窗口）]
 * 统计未来 36 小时内（target >= now && target <= now + 36h）状态为 pending 且未被让位的 plan 与 appointment 数量。
 * 仅当「活跃 plan 为 0 且 plan + appointment 总数 < 2」时触发低频预填充邀请。
 */
export function computeScheduleWaterLevel(state, nowContext = {}) {
  const clean = sanitizeAppointmentsState(state)
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const nowTotal = toTotalMinutes(nowDay, nowClock)
  const windowEnd = nowTotal + PLAN_PREFILL_WINDOW_MINUTES

  const activeStream = resolveActiveScheduleStream(clean.items, nowDay, nowClock)
  const inWindow = activeStream.filter(item => {
    const targetTotal = toTotalMinutes(item.day, item.time)
    return targetTotal >= nowTotal && targetTotal <= windowEnd
  })

  const activePlanCount = inWindow.filter(item => getScheduleKind(item) === SCHEDULE_SOURCE_PLAN).length
  const activeAppointmentCount = inWindow.filter(item => getScheduleKind(item) === SCHEDULE_SOURCE_APPOINTMENT).length
  const totalStoryNodes = activePlanCount + activeAppointmentCount
  const needsPrefill = activePlanCount === 0 && totalStoryNodes < 2

  return {
    windowHours: PLAN_PREFILL_WINDOW_HOURS,
    activePlanCount,
    activeAppointmentCount,
    totalStoryNodes,
    needsPrefill,
  }
}

/**
 * 判断事项是否为当前仍活跃的待办：
 * - 必须是 pending；
 * - 若为 routine 且超时超过 90 分钟（diff < -90，faded: true），视为已过时自动淡出；
 * - 若为 appointment 且超时超过 4 小时（diff < -240）或已跨天（item.day < nowDay），视为已错过自动归档（faded: true）；
 * - 同日超时 4 小时内的 appointment 仍保留「已超时」提醒爽约。
 */
export function isActivePendingAppointment(item, nowDay, nowClock) {
  if (!item || item.status !== 'pending') return false
  return !evaluateAppointmentTiming(item, nowDay, nowClock).faded
}

function resolveTargetDay(args, nowDay) {
  if (args?.day !== undefined && args?.day !== null && args?.day !== '') {
    const parsedDay = Math.floor(Number(args.day))
    if (!Number.isFinite(parsedDay) || parsedDay < 1) {
      return { ok: false, error: 'day 必须是大于等于 1 的正整数' }
    }
    return { ok: true, day: parsedDay }
  }
  if (args?.dayOffset !== undefined && args?.dayOffset !== null && args?.dayOffset !== '') {
    const parsedOffset = Math.floor(Number(args.dayOffset))
    if (!Number.isFinite(parsedOffset) || parsedOffset < 0) {
      return { ok: false, error: 'dayOffset 必须是大于等于 0 的整数' }
    }
    return { ok: true, day: nowDay + parsedOffset }
  }
  return { ok: true, day: nowDay }
}

function findMatchingScheduleItem(items, { id, title, preferredDay = null } = {}) {
  if (id) {
    return items.find(item => item.id === id) || null
  }
  if (!title) return null
  const pending = items.filter(item => item.status === 'pending')
  const pool =
    preferredDay !== null
      ? [
          ...pending.filter(item => item.day === preferredDay),
          ...pending.filter(item => item.day !== preferredDay),
        ]
      : pending
  return (
    pool.find(item => item.title === title) ||
    pool.find(item => item.title.includes(title) || title.includes(item.title)) ||
    null
  )
}

function formatScheduleLine(item, nowDay, nowClock) {
  const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
  const srcLabel = formatScheduleKindLabel(item)
  const loc = item.location ? `（${item.location}）` : ''
  return `[${item.id}|${srcLabel}] 第${item.day}天 ${item.time}「${item.title}」${loc} · ${timing.label}`
}

function applyScheduleListAction(currentState, ensured, args, nowDay, nowClock) {
  let viewState = ensured
  let filterDay = null
  if (args?.day !== undefined && args?.day !== null && args?.day !== '') {
    const parsedDay = Math.floor(Number(args.day))
    if (!Number.isFinite(parsedDay) || parsedDay < 1) {
      return { ok: false, error: 'day 必须是大于等于 1 的正整数', state: currentState }
    }
    filterDay = parsedDay
    viewState = ensureDailyRoutines(viewState, filterDay).state
  }

  const rawStatusFilter = String(args?.status ?? 'all').trim().toLowerCase()
  const statusFilter = rawStatusFilter === 'canceled' ? 'cancelled' : rawStatusFilter
  if (!['all', 'pending', 'completed', 'cancelled'].includes(statusFilter)) {
    return { ok: false, error: 'status 必须是 all、pending、completed 或 cancelled', state: currentState }
  }
  const sourceFilter = String(args?.kind ?? args?.source ?? 'all').trim().toLowerCase()
  if (
    !['all', SCHEDULE_SOURCE_ROUTINE, SCHEDULE_SOURCE_PLAN, SCHEDULE_SOURCE_APPOINTMENT].includes(sourceFilter)
  ) {
    return { ok: false, error: 'source 必须是 all、routine、plan 或 appointment', state: currentState }
  }

  const matched = sortAppointmentsChronologically(
    viewState.items.filter(item => {
      if (filterDay !== null && item.day !== filterDay) return false
      if (statusFilter !== 'all' && item.status !== statusFilter) return false
      if (sourceFilter !== 'all' && getScheduleKind(item) !== sourceFilter) return false
      return true
    }),
  ).map(item => ({ ...item, timing: evaluateAppointmentTiming(item, nowDay, nowClock) }))

  const lines = matched.map(item => `- ${formatScheduleLine(item, nowDay, nowClock)}`)
  return {
    ok: true,
    readOnly: true,
    count: matched.length,
    items: matched,
    message: lines.length ? lines.join('\n') : '未找到匹配的日程或约定。',
    state: currentState,
  }
}

function applyScheduleUpdateAction(ensured, action, args, nowDay, nowIso) {
  const targetId = cleanText(args?.id, 40)
  const matchTitle = cleanText(args?.title, 80)
  if (!targetId && !matchTitle) {
    return { ok: false, error: `${action} 操作必须提供 id（或待办事项的 title）以定位目标`, state: ensured }
  }

  const items = ensured.items.map(item => ({ ...item }))
  const target = findMatchingScheduleItem(items, {
    id: targetId,
    title: targetId ? '' : matchTitle,
    preferredDay: nowDay,
  })
  if (!target) {
    return {
      ok: false,
      error: `未找到匹配的日程或约定（id=${targetId || '无'}，title=${matchTitle || '无'}）`,
      state: ensured,
    }
  }

  let changed = false
  if (
    (args?.day !== undefined && args?.day !== null && args?.day !== '') ||
    (args?.dayOffset !== undefined && args?.dayOffset !== null && args?.dayOffset !== '')
  ) {
    const dayRes = resolveTargetDay(args, nowDay)
    if (!dayRes.ok) return { ok: false, error: dayRes.error, state: ensured }
    target.day = dayRes.day
    changed = true
  }

  if (args?.time !== undefined && args?.time !== null && args?.time !== '') {
    const nextTime = normalizeClockTime(args.time)
    if (!nextTime) {
      return { ok: false, error: `${action} 操作的 time 必须是 24 小时制 HH:MM 格式（如 19:30）`, state: ensured }
    }
    target.time = nextTime
    changed = true
  }

  const explicitNewTitle =
    args?.newTitle !== undefined && args?.newTitle !== null && String(args.newTitle).trim() !== ''
      ? cleanText(args.newTitle, 80)
      : targetId && matchTitle
        ? matchTitle
        : ''
  if (explicitNewTitle) {
    target.title = explicitNewTitle
    changed = true
  }

  if (args?.location !== undefined && args?.location !== null) {
    target.location = cleanText(args.location, 40)
    changed = true
  }

  if (!changed) {
    return {
      ok: false,
      error: `${action} 操作必须至少提供 day、dayOffset、time、title/newTitle 或 location 中的一项`,
      state: ensured,
    }
  }

  target.updatedAt = nowIso
  const nextState = sanitizeAppointmentsState({ ...ensured, items })
  const locText = target.location ? `（地点：${target.location}）` : ''
  return {
    ok: true,
    alreadyDone: false,
    id: target.id,
    kind: getScheduleKind(target),
    status: target.status,
    appointment: { ...target },
    item: { ...target },
    message: `已更新 ${target.id}：第${target.day}天 ${target.time}「${target.title}」${locText}。`,
    state: nextState,
  }
}

/**
 * [统一日程与约定 CRUD 工具纯状态变更]
 * 供后台结算 Agent 的 schedule_appointment 工具调用：
 * - list：按 day / status / source(kind) 筛选查询日程文档（只读不落盘）；
 * - create / add：新增一条 kind='appointment'（默认）或 kind='plan' 事项，支持 day 或 dayOffset，校验 HH:MM，防重复；
 * - reschedule / update：修改已有 appointment、plan 或 routine 的 day / dayOffset / time / title(newTitle) / location；
 * - complete：标记已完成（appointment / plan / routine 通用）；
 * - cancel / delete：标记为 cancelled（appointment / plan / routine 通用，保留记录防止 routine 被程序重新生成复活）。
 */
export function applyAppointmentTool(currentState, args = {}, nowContext = {}) {
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const action = String(args?.action ?? '').trim().toLowerCase()
  const nowIso = new Date().toISOString()

  // 自动幂等预铺今天 + 明天（nowDay 与 nowDay + 1）剧情节点流
  const ensured = ensureRoutineWindow(currentState, nowDay).state

  if (action === 'list') {
    return applyScheduleListAction(currentState, ensured, args, nowDay, nowClock)
  }

  if (action === 'add' || action === 'create') {
    const rawKind = String(args?.kind ?? args?.source ?? SCHEDULE_SOURCE_APPOINTMENT)
      .trim()
      .toLowerCase()
    if (rawKind !== SCHEDULE_SOURCE_APPOINTMENT && rawKind !== SCHEDULE_SOURCE_PLAN) {
      return { ok: false, error: `${action} 操作的 kind 必须是 appointment 或 plan`, state: ensured }
    }
    const title = cleanText(args?.title, 80)
    if (!title) {
      return { ok: false, error: `${action} 操作必须提供非空的 title（简洁事项内容）`, state: ensured }
    }
    const time = normalizeClockTime(args?.time)
    if (!time) {
      return { ok: false, error: `${action} 操作的 time 必须是 24 小时制 HH:MM 格式（如 18:30）`, state: ensured }
    }

    const dayRes = resolveTargetDay(args, nowDay)
    if (!dayRes.ok) return { ok: false, error: dayRes.error, state: ensured }
    const targetDay = dayRes.day

    const location = cleanText(args?.location, 40)
    const kindLabel = formatScheduleKindLabel(rawKind)
    const duplicated = ensured.items.find(
      item =>
        getScheduleKind(item) === rawKind &&
        item.status === 'pending' &&
        item.day === targetDay &&
        item.time === time &&
        item.title === title &&
        item.location === location,
    )
    if (duplicated) {
      return {
        ok: true,
        duplicated: true,
        id: duplicated.id,
        kind: rawKind,
        status: duplicated.status,
        appointment: { ...duplicated },
        item: { ...duplicated },
        message: `已存在相同的待办${kindLabel} ${duplicated.id}（第${duplicated.day}天 ${duplicated.time}「${duplicated.title}」），未重复添加。`,
        state: ensured,
      }
    }

    const id = `${rawKind === SCHEDULE_SOURCE_PLAN ? 'pln' : 'apt'}_${ensured.nextSeq}`
    const entry = {
      id,
      source: rawKind,
      kind: rawKind,
      routineKey: '',
      day: targetDay,
      time,
      title,
      location,
      status: 'pending',
      createdDay: nowDay,
      createdTime: nowClock,
      updatedAt: nowIso,
    }

    const nextState = sanitizeAppointmentsState({
      ...ensured,
      nextSeq: ensured.nextSeq + 1,
      items: [...ensured.items, entry],
    })

    const locText = location ? `（地点：${location}）` : ''
    return {
      ok: true,
      duplicated: false,
      id,
      kind: rawKind,
      status: 'pending',
      appointment: { ...entry },
      item: { ...entry },
      message: `已记录${kindLabel} ${id}：第${targetDay}天 ${time}「${title}」${locText}。`,
      state: nextState,
    }
  }

  if (action === 'update' || action === 'reschedule') {
    return applyScheduleUpdateAction(ensured, action, args, nowDay, nowIso)
  }

  if (action === 'complete' || action === 'cancel' || action === 'delete') {
    const targetId = cleanText(args?.id, 40)
    const targetTitle = cleanText(args?.title, 80)
    if (!targetId && !targetTitle) {
      return { ok: false, error: `${action} 操作必须提供 id 或 title`, state: ensured }
    }

    const items = ensured.items.map(item => ({ ...item }))
    const target = findMatchingScheduleItem(items, {
      id: targetId,
      title: targetTitle,
      preferredDay: nowDay,
    })
    if (!target) {
      return {
        ok: false,
        error: `未找到匹配的待办日程或约定（id=${targetId || '无'}，title=${targetTitle || '无'}）`,
        state: ensured,
      }
    }

    if (target.status !== 'pending') {
      return {
        ok: true,
        alreadyDone: true,
        id: target.id,
        kind: getScheduleKind(target),
        status: target.status,
        appointment: { ...target },
        item: { ...target },
        message: `事项 ${target.id} 此前已标记为${target.status === 'completed' ? '已完成' : '已取消'}。`,
        state: ensured,
      }
    }

    const nextStatus = action === 'complete' ? 'completed' : 'cancelled'
    target.status = nextStatus
    target.updatedAt = nowIso

    const nextState = sanitizeAppointmentsState({ ...ensured, items })
    const kindLabel = formatScheduleKindLabel(target)
    return {
      ok: true,
      alreadyDone: false,
      id: target.id,
      kind: getScheduleKind(target),
      status: nextStatus,
      appointment: { ...target },
      item: { ...target },
      message: `已将${kindLabel} ${target.id}（「${target.title}」）标记为${nextStatus === 'completed' ? '已完成' : '已取消'}。`,
      state: nextState,
    }
  }

  return {
    ok: false,
    error: 'action 必须是 list、create、add、reschedule、update、complete、cancel 或 delete',
    state: ensured,
  }
}

/**
 * [前台只读日程查询（schedule_read）]
 * 供前台正文 Agent 在玩家询问「今天/明天有什么安排」「几点有空」时按需查阅，绝不修改持久化状态。
 */
export function queryScheduleRead(currentState, args = {}, nowContext = {}) {
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const weekday = String(nowContext.weekday || getWeekdayForDay(nowDay))

  let viewState = ensureRoutineWindow(currentState, nowDay).state
  const scope = String(args?.scope || 'today').trim().toLowerCase()
  const sourceFilter = String(args?.source || 'all').trim().toLowerCase()

  let filterDay = null
  if (args?.day !== undefined && args?.day !== null && args?.day !== '') {
    const parsedDay = Math.floor(Number(args.day))
    if (!Number.isFinite(parsedDay) || parsedDay < 1) {
      return { ok: false, error: 'day 必须是大于等于 1 的正整数' }
    }
    filterDay = parsedDay
    viewState = ensureDailyRoutines(viewState, filterDay).state
  }

  const activeStreamIds = new Set(
    resolveActiveScheduleStream(viewState.items, nowDay, nowClock).map(item => item.id),
  )

  const matched = sortAppointmentsChronologically(
    viewState.items.filter(item => {
      if (item.status === 'cancelled') return false
      if (item.status === 'pending' && !activeStreamIds.has(item.id)) return false
      if (sourceFilter !== 'all' && getScheduleKind(item) !== sourceFilter) return false
      if (filterDay !== null) return item.day === filterDay
      if (scope === 'today') return item.day === nowDay
      if (scope === 'upcoming') {
        return item.day >= nowDay && isActivePendingAppointment(item, nowDay, nowClock)
      }
      return true
    }),
  ).map(item => {
    const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
    const kind = getScheduleKind(item)
    return {
      id: item.id,
      source: kind,
      kind,
      day: item.day,
      weekday: getWeekdayForDay(item.day),
      time: item.time,
      title: item.title,
      location: item.location,
      status: item.status,
      timing,
    }
  })

  const headerDay = filterDay !== null ? `第${filterDay}天（${getWeekdayForDay(filterDay)}）` : `第${nowDay}天（${weekday}）`
  const summaryLines = matched.map(item => {
    const srcLabel = formatScheduleKindLabel(item)
    const loc = item.location ? `（${item.location}）` : ''
    return `- 第${item.day}天 ${item.time} [${srcLabel}] ${item.title}${loc}（${item.timing.label}）`
  })

  return {
    ok: true,
    now: { day: nowDay, weekday, clock: nowClock },
    scope: filterDay !== null ? 'day' : scope,
    day: filterDay,
    count: matched.length,
    items: matched,
    summary: summaryLines.length
      ? `${headerDay}日程与约定（当前 ${nowClock}）：\n${summaryLines.join('\n')}`
      : `${headerDay}暂无待办日程或约定。`,
  }
}

function formatTurnReminderStatusLabel(timing) {
  if (timing.status === 'overdue') {
    return `已超时 ${Math.abs(timing.diffMinutes)} 分钟`
  }
  if (timing.status === 'due') {
    return '已到点'
  }
  if (timing.status === 'approaching') {
    return `即将到点，约 ${timing.diffMinutes} 分钟后`
  }
  if (timing.diffMinutes < 60) {
    return `稍后，约 ${timing.diffMinutes} 分钟后`
  }
  const hours = Number((timing.diffMinutes / 60).toFixed(1))
  return `稍后，约 ${hours} 小时后`
}

/**
 * [前台前瞻日程与约定提醒构造器（turnSection）]
 * 从三层日程流（appointment > plan > routine）中经冲突让位（同日 <= 90 分钟）与软计划超时淡出（>90 分钟）过滤后，
 * 按 (day, time) 升序取最近 2 项并补足最近第 1 条未完成约定（去重最多 2~3 条）；无待办时 0 注入。
 */
export function buildAppointmentTurnReminder(state, nowContext = {}) {
  const clean = sanitizeAppointmentsState(state)
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'

  const activePending = resolveActiveScheduleStream(clean.items, nowDay, nowClock)

  if (!activePending.length) {
    return ''
  }

  const selected = activePending.slice(0, TURN_REMINDER_LOOKAHEAD_LIMIT)
  const nearestApt = activePending.find(item => getScheduleKind(item) === SCHEDULE_SOURCE_APPOINTMENT)
  if (nearestApt && !selected.some(item => item.id === nearestApt.id)) {
    selected.push(nearestApt)
  }

  const lines = selected.map(item => {
    const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
    const src = formatScheduleKindLabel(item)
    const loc = item.location ? `（${item.location}）` : ''
    return `- [${src}] 第${item.day}天 ${item.time}「${item.title}」${loc} · ${formatTurnReminderStatusLabel(timing)}`
  })

  return [
    '【接下来临近的日程与约定】',
    ...lines,
    '这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃；正在展开的当下互动与场景不要强行跳过，一旦当下这一幕自然收束，允许按小说节奏自由跨时段甚至跨夜跃迁到流里的下一个剧情节点；如需查看更多日程可调用 `schedule_read`。',
  ].join('\n')
}

/**
 * [后台结算日程与约定上下文构造器（settlementSection）]
 * 向后台结算 Agent 注入三层日程流的当前活跃待办清单、0 噪音 CRUD 调用纪律，
 * 以及「未来 36 小时活剧情水位偏低」时的低频 plan 预填充邀请（水位充足时不附带）。
 */
export function buildAppointmentSettlementSection(state, nowContext = {}) {
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const clean = ensureRoutineWindow(state, nowDay).state
  const pending = resolveActiveScheduleStream(clean.items, nowDay, nowClock)
  const waterLevel = computeScheduleWaterLevel(clean, { day: nowDay, clock: nowClock })

  const lines = [
    `【日程与约定管理工具（schedule_appointment）· 当前时间：第${nowDay}天（${getWeekdayForDay(nowDay)}）${nowClock}】`,
    '调用纪律（平时 0 调用）：',
    '- 仅当本轮剧情明确出现以下情况之一时调用：玩家或双方提出带具体时间点的新约定（`create` / `add`，`kind: "appointment"`，会自动让同窗口冲突的原计划与日常让位）、推迟/改期/改地点或调整已有事项（`reschedule` / `update`）、完成某项日程/计划/约定（`complete`）、玩家明确推翻/打消/取消某项已有 `plan` 或 `routine` 或约定（`cancel` / `delete`，已取消条目绝不复活），或需要核对多日排期（`list`）。',
    '- 普通闲聊、泛泛口头提议或未定时间的客套话不要调用。',
  ]

  if (waterLevel.needsPrefill) {
    lines.push(
      '【低频动态计划预填充邀请（当前活剧情水位偏低）】',
      `- 未来 ${waterLevel.windowHours} 小时内活跃动态计划（plan）为 0 条、且 plan + appointment 总数仅 ${waterLevel.totalStoryNodes} 条。可结合近期剧情、关系阶段、生理期状态与星期几，调用 \`schedule_appointment(action: "create", kind: "plan", ...)\` 往今天稍后或明天预填 1~2 条林微的动态计划（剧情引子）。`,
      '- 硬边界：只写时间、地点与林微的打算/引子，绝不提前写死剧情结果或替玩家做决定；动态计划属于软计划，玩家随时可推翻或用新约定覆盖。',
    )
  }

  if (!pending.length) {
    lines.push('当前待办日程与约定：无。')
  } else {
    lines.push('当前待办日程与约定：')
    for (const item of pending) {
      const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
      const srcLabel = formatScheduleKindLabel(item)
      const loc = item.location ? ` · 地点：${item.location}` : ''
      const deltaDesc =
        timing.status === 'upcoming' || timing.status === 'approaching'
          ? `还有 ${timing.diffMinutes} 分钟`
          : timing.diffMinutes === 0
            ? '正好到点'
            : `已过 ${Math.abs(timing.diffMinutes)} 分钟`
      lines.push(
        `- [${item.id}|${srcLabel}] 第${item.day}天 ${item.time}「${item.title}」${loc}（${timing.label}，${deltaDesc}）`,
      )
    }
  }

  return lines.join('\n')
}

const AFTERNOON_PHONE_FALLBACK_TIME = Object.freeze({
  时空: { 累计天数: 4, 星期: '周四', 当前时间: '14:30' },
})

const FRIDAY_SCHEDULE_FALLBACK_TIME = Object.freeze({
  时空: { 累计天数: 5, 星期: '周五', 当前时间: '11:35' },
})

export function registerLinweiAppointmentsModule(ctx) {
  const tavern = ctx?.tavern
  if (!tavern) return

  // 严格按 (turn, textVersion) 缓存；底层由 publishOutput/readOutput 隔离存储，与 phone.mjs 互不覆盖。
  const cache = new Map() // gameId -> { turn, textVersion, state }
  const fallbackOutputs = new Map() // gameId -> Map<`${turn}:${textVersion}`, state>（仅当宿主无 publishOutput 时兜底）
  const timeline = createTimelineStore(tavern)
  const {
    withGameLock,
    readGameData,
    flushGameData,
    readTurnHead,
    readTurnStatData,
    resolveOpeningPreset,
    readTurnTextVersion,
    readTurnSourceDigest,
  } = timeline

  async function readNowContext(gameId, turnHint = 0) {
    const statData = await readTurnStatData(gameId, turnHint)
    if (statData) return extractAppointmentsNowContext(statData)
    const preset = await resolveOpeningPreset(gameId)
    return extractAppointmentsNowContext(
      preset === OPENING_PRESET_AFTERNOON_PHONE
        ? AFTERNOON_PHONE_FALLBACK_TIME
        : preset === OPENING_PRESET_FRIDAY_SCHEDULE
          ? FRIDAY_SCHEDULE_FALLBACK_TIME
          : null,
    )
  }

  async function createOpeningAppointmentsState(gameId) {
    const preset = await resolveOpeningPreset(gameId)
    return createInitialAppointmentsState(preset)
  }

  async function loadAppointmentsAtMost(gameId, maxTurn, { allowAutoCommit = true } = {}) {
    if (maxTurn < 1) return createOpeningAppointmentsState(gameId)

    if (typeof tavern.readOutput === 'function') {
      let rec = null
      try {
        rec = await tavern.readOutput({
          gameId,
          turn: maxTurn,
          plugin: APPOINTMENTS_PLUGIN_NAME,
          name: APPOINTMENTS_OUTPUT_NAME,
        })
      } catch {}
      const hasRec = Boolean(rec?.value && typeof rec.value === 'object')
      const recTurn = hasRec ? (Number(rec.turn) > 0 ? Math.floor(Number(rec.turn)) : maxTurn) : 0
      if (hasRec && recTurn >= maxTurn) {
        return sanitizeAppointmentsState(rec.value)
      }
      // 前缀哈希漂移自愈（例如热推更新开场白导致历史轮次 textVersion 漂移）：
      // 按 (turn, sourceDigest) 从共享 gameData 归档中精确恢复 <= maxTurn 的最新日程状态并重锚。
      const gameData = await readGameData(gameId)
      const archived = await findSnapshotInArchive(gameData?.appointmentsArchive, {
        maxTurn,
        minTurnExclusive: recTurn,
        readSourceDigest: t => readTurnSourceDigest(gameId, t),
      })
      if (archived?.state) {
        const recovered = sanitizeAppointmentsState(archived.state)
        if (allowAutoCommit && typeof tavern.publishOutput === 'function') {
          try {
            await tavern.publishOutput({
              gameId,
              turn: archived.turn,
              name: APPOINTMENTS_OUTPUT_NAME,
              value: recovered,
            })
          } catch {}
        }
        return recovered
      }
      if (hasRec) {
        return sanitizeAppointmentsState(rec.value)
      }
      return createOpeningAppointmentsState(gameId)
    }

    // 兜底：无 readOutput 的最小测试环境，按 (turn, textVersion) 回溯匹配
    const bucket = fallbackOutputs.get(gameId)
    if (!bucket || bucket.size === 0) return createOpeningAppointmentsState(gameId)
    for (let t = maxTurn; t >= 1; t -= 1) {
      const key = (await readTurnTextVersion(gameId, t)) || ''
      const hit = bucket.get(`${t}:${key}`)
      if (hit) return sanitizeAppointmentsState(hit)
    }
    return createOpeningAppointmentsState(gameId)
  }

  async function commitAppointments(gameId, clean, { turn, textVersion, sourceDigest } = {}) {
    const anchoredTurn = Math.max(1, Math.floor(Number(turn) || 1))
    let anchoredKey = normalizeTextVersion(textVersion)

    if (typeof tavern.publishOutput === 'function') {
      const saved = await tavern.publishOutput({
        gameId,
        turn: anchoredTurn,
        name: APPOINTMENTS_OUTPUT_NAME,
        value: clean,
      })
      const savedKey = normalizeTextVersion(saved?.textVersion)
      if (savedKey) anchoredKey = savedKey
    } else {
      if (!anchoredKey) anchoredKey = (await readTurnTextVersion(gameId, anchoredTurn)) || ''
      let bucket = fallbackOutputs.get(gameId)
      if (!bucket) {
        bucket = new Map()
        fallbackOutputs.set(gameId, bucket)
      }
      bucket.set(`${anchoredTurn}:${anchoredKey}`, structuredClone(clean))
    }

    const anchoredSourceDigest =
      typeof sourceDigest === 'string' && sourceDigest
        ? sourceDigest
        : await readTurnSourceDigest(gameId, anchoredTurn)
    if (anchoredSourceDigest) {
      const gameData = await readGameData(gameId)
      const nextArchive = recordSnapshotInArchive(gameData.appointmentsArchive, {
        turn: anchoredTurn,
        sourceDigest: anchoredSourceDigest,
        textVersion: anchoredKey,
        state: clean,
      })
      if (nextArchive) {
        gameData.appointmentsArchive = nextArchive
        await flushGameData(gameId)
      }
    }

    cache.set(gameId, { turn: anchoredTurn, textVersion: anchoredKey, state: clean })
    return { turn: anchoredTurn, textVersion: anchoredKey }
  }

  async function publishAppointments(gameId, state, reason = 'update', turn = null, nowContext = null) {
    const pendingCount = nowContext
      ? resolveActiveScheduleStream(state?.items || [], nowContext.day, nowContext.clock).length
      : (state?.items || []).filter(item => item.status === 'pending').length
    const completedCount = (state?.items || []).filter(item => item.status === 'completed').length
    await timeline.publishState({
      gameId,
      channel: APPOINTMENTS_STATE_CHANNEL,
      reason,
      turn,
      data: { pendingCount, completedCount },
    })
  }

  // 1. 后台结算 Agent 完整 CRUD 工具（schedule_appointment，不注册到前台）
  if (typeof tavern.settlementTool === 'function') {
    tavern.settlementTool({
      name: 'schedule_appointment',
      description:
        '统一管理林微的三层日程流：双方约定（appointment，高优先级）、动态计划/剧情引子（plan，中优先级软计划）与程序日常底稿（routine，低优先级兜底）。支持完整 CRUD：list 查询 / create 或 add 新增约定或动态计划 / reschedule 或 update 改期改地点改内容 / complete 标记完成 / cancel 或 delete 推翻取消（appointment、plan、routine 均支持）。',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list', 'create', 'add', 'reschedule', 'update', 'complete', 'cancel', 'delete'],
            description:
              '操作类型：list 查询日程、create/add 新增约定或动态计划、reschedule/update 修改已有事项、complete 标记已完成、cancel/delete 推翻取消',
          },
          kind: {
            type: 'string',
            enum: ['appointment', 'plan'],
            description:
              '事项类型（create/add 时可选，默认 appointment）：appointment 为双方约定（高优先级，自动压制同窗口 plan 与 routine）；plan 为林微的动态计划/剧情引子（中优先级软计划）',
          },
          id: {
            type: 'string',
            description: '事项 ID（如 apt_1、pln_2 或 rt_d5_cafe）；reschedule / update / complete / cancel / delete 时优先填写',
          },
          day: {
            type: 'integer',
            minimum: 1,
            description: '目标第几天（正整数）；create / add / reschedule / update / list 时可填',
          },
          dayOffset: {
            type: 'integer',
            minimum: 0,
            description: '相对当前天数的偏移量（0=今天，1=明天）；create / add / reschedule / update 且未填 day 时使用',
          },
          time: {
            type: 'string',
            description: '时间，24 小时制 HH:MM（如 18:30）；create / add 时必填，reschedule / update 时可选',
          },
          title: {
            type: 'string',
            description:
              '事项内容（如“一起在客厅吃午饭”或“去旧书店挑画册”）；create / add 时必填，reschedule / update / complete / cancel / delete 无 id 时用于匹配，或与 id 同传作为新标题',
          },
          newTitle: {
            type: 'string',
            description: 'reschedule / update 时若按 title 匹配旧事项并同时改名，填写此字段作为新标题',
          },
          location: {
            type: 'string',
            description: '可选地点（如“街角咖啡馆”）；create / add / reschedule / update 时可填',
          },
          status: {
            type: 'string',
            enum: ['all', 'pending', 'completed', 'cancelled'],
            description: 'list 筛选状态（默认 all）',
          },
          source: {
            type: 'string',
            enum: ['all', 'routine', 'plan', 'appointment'],
            description: 'list 筛选来源：routine 日常 / plan 动态计划 / appointment 约定 / all 全部（默认 all）',
          },
        },
        required: ['action'],
        additionalProperties: false,
      },
      async execute({ gameId, turn, arguments: args }) {
        if (!gameId) return { ok: false, error: '缺少 gameId' }
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const targetTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : Math.max(1, head.turn)
          const nowContext = await readNowContext(gameId, targetTurn)
          const currentState = await loadAppointmentsAtMost(gameId, targetTurn)
          const res = applyAppointmentTool(currentState, args || {}, nowContext)
          if (!res.ok) {
            return { ok: false, error: res.error }
          }
          if (res.readOnly) {
            return {
              ok: true,
              readOnly: true,
              count: res.count,
              items: res.items,
              message: res.message,
            }
          }
          if (!res.duplicated && !res.alreadyDone) {
            await commitAppointments(gameId, res.state, {
              turn: targetTurn,
              textVersion: head.turn === targetTurn ? head.textVersion : null,
            })
            await publishAppointments(gameId, res.state, 'tool', targetTurn, nowContext)
          }
          return {
            ok: true,
            id: res.id,
            status: res.status || res.appointment?.status || 'pending',
            duplicated: Boolean(res.duplicated),
            alreadyDone: Boolean(res.alreadyDone),
            message: res.message,
            appointment: res.appointment,
            item: res.item,
          }
        })
      },
    })
  }

  const resolveToolGameId = (args, execCtx) =>
    String(
      execCtx?.agent?.session?.id ||
        execCtx?.session?.id ||
        execCtx?.gameId ||
        args?.gameId ||
        '',
    ).trim()

  // 2. 前台正文 Agent 轻量只读查询工具（schedule_read，按需查阅，不常驻塞满前台上下文）
  if (typeof tavern.registerTool === 'function') {
    tavern.registerTool({
      name: 'schedule_read',
      description:
        '只读查询林微今日或未来的日程与约定清单（包含日常安排与双方约定）。仅当陈言询问「今天/明天有什么安排」「几点有空」「之后有什么约定」或剧情需要确认时间安排时按需调用，平时不要调用。',
      parameters: {
        type: 'object',
        properties: {
          day: {
            type: 'integer',
            minimum: 1,
            description: '可选：指定查询第几天（正整数）；省略时按 scope 返回',
          },
          scope: {
            type: 'string',
            enum: ['today', 'upcoming', 'all'],
            description: '查询范围：today（今天全部日程，默认）、upcoming（今天及未来待办）、all（全部未取消事项）',
          },
          source: {
            type: 'string',
            enum: ['all', 'routine', 'plan', 'appointment'],
            description: '可选筛选来源：all（全部，默认）/ routine（仅日常）/ plan（仅动态计划）/ appointment（仅约定）',
          },
        },
        additionalProperties: false,
      },
      output: {
        schema: { type: 'string' },
        render: (_args, text) => [{ type: 'text', text: String(text || '') }],
      },
      modes: ['play', 'story'],
      instruction: [
        '【日程与约定查询工具 · schedule_read】',
        '- 仅当陈言询问「今天/明天有什么安排」「几点有空」「之后有什么约定」或剧情需要确认今日/未来日程与约定时，按需调用 `schedule_read` 查询；平时不要调用。',
      ].join('\n'),
      async execute(rawArgs = {}, execCtx = {}) {
        const gameId = resolveToolGameId(rawArgs, execCtx)
        if (!gameId) return JSON.stringify({ ok: false, error: '无法定位当前对局会话' })
        const args =
          rawArgs && typeof rawArgs === 'object' && rawArgs.arguments && typeof rawArgs.arguments === 'object'
            ? rawArgs.arguments
            : rawArgs || {}
        const turn = execCtx?.turn ?? execCtx?.agent?.phase?.turn ?? rawArgs?.turn
        const storyTurn = execCtx?.storyTurn ?? rawArgs?.storyTurn
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn =
            head.settled && head.generating && !(Number(storyTurn) > 0)
              ? head.turn + 1
              : resolveActiveTurn({ storyTurn, turn, headTurn: head.turn })
          const baseTurn =
            head.generating || (Number(storyTurn) > 0 && Number(storyTurn) >= head.turn)
              ? Math.max(0, activeTurn - 1)
              : head.turn > 0
                ? head.turn
                : Math.max(0, activeTurn - 1)
          const [state, nowContext] = await Promise.all([
            loadAppointmentsAtMost(gameId, baseTurn),
            readNowContext(gameId, baseTurn > 0 ? baseTurn : 1),
          ])
          return JSON.stringify(queryScheduleRead(state, args, nowContext))
        })
      },
    })
  }

  // 3. 后台结算上下文：当前待办日程与约定清单
  if (typeof tavern.settlementSection === 'function') {
    tavern.settlementSection({
      name: 'linwei-appointments-settlement',
      async text({ gameId, turn }) {
        if (!gameId) return ''
        return withGameLock(gameId, async () => {
          const targetTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : 1
          const [state, nowContext] = await Promise.all([
            loadAppointmentsAtMost(gameId, targetTurn),
            readNowContext(gameId, targetTurn),
          ])
          return buildAppointmentSettlementSection(state, nowContext)
        })
      },
    })
  }

  // 4. 前台 turnSection 前瞻日程与约定提醒（最近 2 项待办 + 额外补足最近第 1 条未完成约定，无待办时 0 注入）
  if (typeof tavern.turnSection === 'function') {
    tavern.turnSection({
      name: 'linwei-appointments-reminder',
      position: 'after',
      async text({ gameId, turn, storyTurn }) {
        if (!gameId) return ''
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const activeTurn = resolveActiveTurn({ storyTurn, turn, headTurn: head.turn })
          // 严格取 Turn <= activeTurn - 1 的已结算基线，绝不泄露重生成轮次旧版本的日程变更
          const baseTurn = Math.max(0, activeTurn - 1)
          const [rawState, nowContext] = await Promise.all([
            loadAppointmentsAtMost(gameId, baseTurn),
            readNowContext(gameId, baseTurn > 0 ? baseTurn : 1),
          ])
          const state = ensureRoutineWindow(rawState, nowContext.day).state
          return buildAppointmentTurnReminder(state, nowContext)
        })
      },
    })
  }

  // 5. 结算完成与时间线变化同步推送（回退 / 重生成 / 切换版本）
  if (typeof tavern.onTurnSettled === 'function') {
    tavern.onTurnSettled(payload => {
      const gameId = payload?.gameId
      if (!gameId) return
      withGameLock(gameId, async () => {
        cache.delete(gameId)
        const settledTurn = Math.max(1, Math.floor(Number(payload?.turn) || 1))
        const [rawState, nowContext] = await Promise.all([
          loadAppointmentsAtMost(gameId, settledTurn),
          readNowContext(gameId, settledTurn),
        ])
        const state = ensureRoutineWindow(rawState, nowContext.day).state
        cache.set(gameId, {
          turn: settledTurn,
          textVersion: payload?.textVersion ?? null,
          state,
        })
        await publishAppointments(gameId, state, 'turn-settled', settledTurn, nowContext)
      }).catch(() => {})
    })
  }

  if (typeof tavern.onTimelineChanged === 'function') {
    tavern.onTimelineChanged(payload => {
      const gameId = payload?.gameId
      if (!gameId) return
      withGameLock(gameId, async () => {
        cache.delete(gameId)
        const head = await readTurnHead(gameId)
        const targetTurn =
          payload?.kind === 'rollback' && Number(payload?.turn) >= 0
            ? Math.floor(Number(payload.turn))
            : head.turn
        const [rawState, nowContext] = await Promise.all([
          loadAppointmentsAtMost(gameId, targetTurn),
          readNowContext(gameId, targetTurn > 0 ? targetTurn : 1),
        ])
        const state = ensureRoutineWindow(rawState, nowContext.day).state
        await publishAppointments(gameId, state, `timeline-${payload?.kind || 'change'}`, targetTurn, nowContext)
      }).catch(() => {})
    })
  }

  // 6. 状态栏查询 RPC：appointments:state
  if (typeof tavern.handle === 'function') {
    try {
      tavern.handle(`${APPOINTMENTS_PLUGIN_NAME}/appointments:state`, async ({ gameId, turn } = {}) => {
        if (!gameId) throw new Error('缺少 gameId')
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const requestedTurn = Number(turn) > 0 ? Math.floor(Number(turn)) : null
          const targetTurn = requestedTurn !== null ? requestedTurn : head.turn
          const isReadingHead = requestedTurn === null || targetTurn === head.turn

          let state = null
          if (isReadingHead) {
            const cached = cache.get(gameId)
            if (cached && cached.turn === targetTurn && cached.textVersion === head.textVersion) {
              state = cached.state
            }
          }
          const nowContext = await readNowContext(gameId, targetTurn > 0 ? targetTurn : 1)
          if (!state) {
            const loaded = await loadAppointmentsAtMost(gameId, targetTurn)
            state = ensureRoutineWindow(loaded, nowContext.day).state
            if (isReadingHead) {
              cache.set(gameId, { turn: targetTurn, textVersion: head.textVersion, state })
            }
          } else {
            state = ensureRoutineWindow(state, nowContext.day).state
          }

          const pending = resolveActiveScheduleStream(
            state.items,
            nowContext.day,
            nowContext.clock,
          ).map(item => ({
            ...item,
            timing: evaluateAppointmentTiming(item, nowContext.day, nowContext.clock),
          }))

          const completed = sortAppointmentsChronologically(
            state.items.filter(item => item.status === 'completed'),
          ).map(item => ({
            ...item,
            timing: evaluateAppointmentTiming(item, nowContext.day, nowContext.clock),
          }))

          return {
            ok: true,
            turn: targetTurn,
            latestTurn: head.turn,
            isLatest: !head.turn || !requestedTurn || requestedTurn >= head.turn,
            textVersion: head.textVersion,
            nowContext,
            appointments: pending,
            completedAppointments: completed,
            allAppointments: state.items,
          }
        })
      })
    } catch {}
  }
}
