// 《同居女友（林微）》后台约定管理与到点自动提醒模块
// - 仅向后台结算 Agent 注册 schedule_appointment 工具与 settlementSection 活跃约定清单（不污染前台工具列表）；
// - 使用 tavern.publishOutput / readOutput 严格绑定 (turn, textVersion) 时间线，确保回退、重生成、切换版本 100% 同步还原；
// - 前台 turnSection 仅在约定临近（<=30m）、到点（-60m~0m）或超时（<-60m）时按需注入提醒，远期约定 0 Token 静默；
// - 通过 publishState('appointments') 与 appointments:state RPC 实时同步到状态栏「📅 待履行约定」清单。

import {
  parseClockMinutes,
  OPENING_PRESET_AFTERNOON_PHONE,
  detectLinweiOpeningPreset,
} from './controller.mjs'

export const APPOINTMENTS_PLUGIN_NAME = 'linwei-mvu-controller'
export const APPOINTMENTS_OUTPUT_NAME = 'appointments'
export const APPOINTMENTS_STATE_CHANNEL = 'appointments'
export const APPOINTMENTS_MAX_ITEMS = 30
export const APPOINTMENT_APPROACHING_MINUTES = 30
export const APPOINTMENT_DUE_GRACE_MINUTES = 60

function cleanText(value, maxLen) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function normalizeClockTime(rawTime) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(rawTime ?? '').trim())
  if (!match) return null
  const hh = Number(match[1])
  const mm = Number(match[2])
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return null
  }
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function toTotalMinutes(day, clockText) {
  const normalizedDay = Math.max(1, Math.floor(Number(day) || 1))
  const clockMins = parseClockMinutes(clockText)
  return (normalizedDay - 1) * 1440 + clockMins
}

export function createInitialAppointmentsState() {
  return {
    version: 1,
    nextSeq: 1,
    items: [],
  }
}

export function sanitizeAppointmentsState(raw) {
  if (!raw || typeof raw !== 'object') return createInitialAppointmentsState()
  const rawItems = Array.isArray(raw.items) ? raw.items : []
  const items = []
  let maxSeq = 0
  const seenIds = new Set()

  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i]
    if (!item || typeof item !== 'object') continue
    const title = cleanText(item.title, 80)
    const time = normalizeClockTime(item.time)
    const day = Math.floor(Number(item.day))
    if (!title || !time || !Number.isFinite(day) || day < 1) continue

    let id = cleanText(item.id, 32)
    const seqMatch = /^apt_(\d+)$/.exec(id)
    if (seqMatch) {
      maxSeq = Math.max(maxSeq, Number(seqMatch[1]))
    }
    if (!id || seenIds.has(id)) {
      maxSeq += 1
      id = `apt_${maxSeq}`
    }
    seenIds.add(id)

    const status =
      item.status === 'completed' || item.status === 'cancelled' ? item.status : 'pending'
    items.push({
      id,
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
    version: 1,
    nextSeq,
    items: trimmed,
  }
}

export function sortAppointmentsChronologically(items = []) {
  return [...items].sort((a, b) => {
    const d = (Number(a.day) || 1) - (Number(b.day) || 1)
    if (d !== 0) return d
    const t = parseClockMinutes(a.time) - parseClockMinutes(b.time)
    if (t !== 0) return t
    return String(a.id || '').localeCompare(String(b.id || ''))
  })
}

export function extractAppointmentsNowContext(variablesOrStatData) {
  const root =
    variablesOrStatData &&
    typeof variablesOrStatData === 'object' &&
    variablesOrStatData.stat_data &&
    typeof variablesOrStatData.stat_data === 'object'
      ? variablesOrStatData.stat_data
      : variablesOrStatData && typeof variablesOrStatData === 'object'
        ? variablesOrStatData
        : {}

  const day = Math.max(1, Math.floor(Number(root?.时空?.累计天数) || 1))
  const clock = normalizeClockTime(root?.时空?.当前时间) || '12:00'
  const weekday = String(root?.时空?.星期 || '周一')
  return {
    day,
    clock,
    weekday,
    gameTime: `第${day}天 ${clock}`,
  }
}

/**
 * [约定时间差评估]
 * 计算目标约定时间与当前游戏时间的分钟差（diff = targetTotalMin - nowTotalMin），
 * 映射为四档状态：待办（diff > 30）、即将到点（0 < diff <= 30）、已到点（-60 <= diff <= 0）、已超时（diff < -60）。
 */
export function evaluateAppointmentTiming(item, nowDay, nowClock) {
  const targetTotal = toTotalMinutes(item?.day, item?.time)
  const nowTotal = toTotalMinutes(nowDay, nowClock)
  const diff = targetTotal - nowTotal

  if (diff > APPOINTMENT_APPROACHING_MINUTES) {
    return { status: 'upcoming', diffMinutes: diff, label: '待办' }
  }
  if (diff > 0) {
    return { status: 'approaching', diffMinutes: diff, label: '即将到点' }
  }
  if (diff >= -APPOINTMENT_DUE_GRACE_MINUTES) {
    return { status: 'due', diffMinutes: diff, label: '已到点' }
  }
  return { status: 'overdue', diffMinutes: diff, label: '已超时' }
}

/**
 * [约定工具纯状态变更]
 * 供后台结算 Agent 的 schedule_appointment 工具调用：
 * - add：支持 day（正整数）或 dayOffset（相对天数），强制校验 HH:MM，防重复添加完全相同的待履行约定，返回短 ID（apt_N）；
 * - complete / cancel：支持按 id 精确匹配，或按 title 匹配待履行约定并标记为已完成/已取消。
 */
export function applyAppointmentTool(currentState, args = {}, nowContext = {}) {
  const state = sanitizeAppointmentsState(currentState)
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const action = String(args?.action ?? '').trim().toLowerCase()
  const nowIso = new Date().toISOString()

  if (action === 'add') {
    const title = cleanText(args?.title, 80)
    if (!title) {
      return { ok: false, error: 'add 操作必须提供非空的 title（简洁约定内容）', state }
    }
    const time = normalizeClockTime(args?.time)
    if (!time) {
      return { ok: false, error: 'add 操作的 time 必须是 24 小时制 HH:MM 格式（如 18:30）', state }
    }

    let targetDay = nowDay
    if (args?.day !== undefined && args?.day !== null && args?.day !== '') {
      const parsedDay = Math.floor(Number(args.day))
      if (!Number.isFinite(parsedDay) || parsedDay < 1) {
        return { ok: false, error: 'day 必须是大于等于 1 的正整数', state }
      }
      targetDay = parsedDay
    } else if (args?.dayOffset !== undefined && args?.dayOffset !== null && args?.dayOffset !== '') {
      const parsedOffset = Math.floor(Number(args.dayOffset))
      if (!Number.isFinite(parsedOffset) || parsedOffset < 0) {
        return { ok: false, error: 'dayOffset 必须是大于等于 0 的整数', state }
      }
      targetDay = nowDay + parsedOffset
    }

    const location = cleanText(args?.location, 40)
    const duplicated = state.items.find(
      item =>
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
        status: duplicated.status,
        appointment: { ...duplicated },
        message: `已存在相同的待履行约定 ${duplicated.id}（第${duplicated.day}天 ${duplicated.time}「${duplicated.title}」），未重复添加。`,
        state,
      }
    }

    const id = `apt_${state.nextSeq}`
    const entry = {
      id,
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
      version: 1,
      nextSeq: state.nextSeq + 1,
      items: [...state.items, entry],
    })

    const locText = location ? `（地点：${location}）` : ''
    return {
      ok: true,
      duplicated: false,
      id,
      status: 'pending',
      appointment: { ...entry },
      message: `已记录约定 ${id}：第${targetDay}天 ${time}「${title}」${locText}。`,
      state: nextState,
    }
  }

  if (action === 'complete' || action === 'cancel') {
    const targetId = cleanText(args?.id, 32)
    const targetTitle = cleanText(args?.title, 80)
    if (!targetId && !targetTitle) {
      return { ok: false, error: `${action} 操作必须提供 id 或 title`, state }
    }

    const items = state.items.map(item => ({ ...item }))
    let target = null

    if (targetId) {
      target = items.find(item => item.id === targetId) || null
      if (target && target.status !== 'pending') {
        return {
          ok: true,
          alreadyDone: true,
          id: target.id,
          status: target.status,
          appointment: { ...target },
          message: `约定 ${target.id} 此前已标记为 ${target.status === 'completed' ? '已完成' : '已取消'}。`,
          state,
        }
      }
    }

    if (!target && targetTitle) {
      const pending = items.filter(item => item.status === 'pending')
      target =
        pending.find(item => item.title === targetTitle) ||
        pending.find(item => item.title.includes(targetTitle) || targetTitle.includes(item.title)) ||
        null
    }

    if (!target) {
      return {
        ok: false,
        error: `未找到匹配的待履行约定（id=${targetId || '无'}，title=${targetTitle || '无'}）`,
        state,
      }
    }

    const nextStatus = action === 'complete' ? 'completed' : 'cancelled'
    target.status = nextStatus
    target.updatedAt = nowIso

    const nextState = sanitizeAppointmentsState({
      version: 1,
      nextSeq: state.nextSeq,
      items,
    })

    return {
      ok: true,
      alreadyDone: false,
      id: target.id,
      status: nextStatus,
      appointment: { ...target },
      message: `已将约定 ${target.id}（「${target.title}」）标记为${nextStatus === 'completed' ? '已完成' : '已取消'}。`,
      state: nextState,
    }
  }

  return { ok: false, error: 'action 必须是 add、complete 或 cancel', state }
}

/**
 * [前台到点提醒构造器（turnSection）]
 * 仅对比待履行约定与当前游戏时间，按 diff = targetTotalMin - nowTotalMin 三档注入提醒：
 * - 0 < diff <= 30：⏰ 约定临近提醒；
 * - -60 <= diff <= 0：🔔 约定到点提醒；
 * - diff < -60：⚠️ 约定超时未履约提醒；
 * - diff > 30 的远期约定不注入前台（返回空串，保持前台 0 噪音）。
 */
export function buildAppointmentTurnReminder(state, nowContext = {}) {
  const clean = sanitizeAppointmentsState(state)
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'

  const pending = sortAppointmentsChronologically(clean.items.filter(item => item.status === 'pending'))
  if (!pending.length) return ''

  const lines = []
  for (const item of pending) {
    const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
    if (timing.status === 'upcoming') continue
    const loc = item.location ? ` · 地点：${item.location}` : ''
    if (timing.status === 'approaching') {
      lines.push(
        `- ⏰ 约定临近提醒：第${item.day}天 ${item.time}「${item.title}」${loc}（距离约定还有 ${timing.diffMinutes} 分钟）。林微可自然做准备、提起即将赴约或发微信确认。`,
      )
    } else if (timing.status === 'due') {
      const desc = timing.diffMinutes === 0 ? '正好到点' : `已到点 ${Math.abs(timing.diffMinutes)} 分钟`
      lines.push(
        `- 🔔 约定到点提醒：第${item.day}天 ${item.time}「${item.title}」${loc}（${desc}）。可自然推进赴约、等待或催促。`,
      )
    } else if (timing.status === 'overdue') {
      lines.push(
        `- ⚠️ 约定超时未履约提醒：第${item.day}天 ${item.time}「${item.title}」${loc}（已超时 ${Math.abs(timing.diffMinutes)} 分钟）。林微可自然表达失落、疑惑或发微信询问。`,
      )
    }
  }

  if (!lines.length) return ''
  return ['【约定时间提醒】', ...lines].join('\n')
}

/**
 * [后台结算约定上下文构造器（settlementSection）]
 * 仅向后台结算 Agent 注入当前活跃约定清单与 0 噪音调用纪律，避免前台工具列表污染。
 */
export function buildAppointmentSettlementSection(state, nowContext = {}) {
  const clean = sanitizeAppointmentsState(state)
  const nowDay = Math.max(1, Math.floor(Number(nowContext.day) || 1))
  const nowClock = normalizeClockTime(nowContext.clock) || '12:00'
  const pending = sortAppointmentsChronologically(clean.items.filter(item => item.status === 'pending'))

  const lines = [
    `【约定管理工具（schedule_appointment）· 当前时间：第${nowDay}天 ${nowClock}】`,
    '调用纪律（平时 0 调用）：',
    '- 仅当本轮剧情中双方明确立下带具体时间点的新约定、修改/取消已有约定、或已完成履约时，才调用 schedule_appointment；普通闲聊、泛泛口头提议或未定时间的客套话不要调用。',
    '- 若修改/改期已有约定，请先 cancel 原约定 id，再 add 新约定；完成赴约或取消时传入对应 id（或 title）。',
  ]

  if (!pending.length) {
    lines.push('当前待履行约定：无。')
  } else {
    lines.push('当前待履行约定：')
    for (const item of pending) {
      const timing = evaluateAppointmentTiming(item, nowDay, nowClock)
      const loc = item.location ? ` · 地点：${item.location}` : ''
      const deltaDesc =
        timing.status === 'upcoming' || timing.status === 'approaching'
          ? `还有 ${timing.diffMinutes} 分钟`
          : timing.diffMinutes === 0
            ? '正好到点'
            : `已过 ${Math.abs(timing.diffMinutes)} 分钟`
      lines.push(
        `- [${item.id}] 第${item.day}天 ${item.time}「${item.title}」${loc}（${timing.label}，${deltaDesc}）`,
      )
    }
  }

  return lines.join('\n')
}

const AFTERNOON_PHONE_FALLBACK_TIME = Object.freeze({
  时空: { 累计天数: 4, 星期: '周四', 当前时间: '14:30' },
})

export function registerLinweiAppointmentsModule(ctx) {
  const tavern = ctx?.tavern
  if (!tavern) return

  // 严格按 (turn, textVersion) 缓存；底层由 publishOutput/readOutput 隔离存储，与 phone.mjs 互不覆盖。
  const cache = new Map() // gameId -> { turn, textVersion, state }
  const fallbackOutputs = new Map() // gameId -> Map<`${turn}:${textVersion}`, state>（仅当宿主无 publishOutput 时兜底）
  const gameLocks = new Map()

  function withGameLock(gameId, fn) {
    if (!gameId) return Promise.resolve().then(fn)
    const prev = gameLocks.get(gameId) || Promise.resolve()
    const run = prev.catch(() => {}).then(fn)
    const tracked = run.finally(() => {
      if (gameLocks.get(gameId) === tracked) gameLocks.delete(gameId)
    })
    gameLocks.set(gameId, tracked)
    return run
  }

  async function readTurnHead(gameId) {
    try {
      if (typeof tavern.getTurnState === 'function') {
        const live = await tavern.getTurnState({ gameId })
        if (live) {
          return {
            turn: Math.max(0, Math.floor(Number(live.turn) || 0)),
            textVersion: live.textVersion ?? null,
            generating: live.generating === true,
            settling: live.settling === true,
            settled: live.settled === true,
          }
        }
      }
    } catch {}
    return { turn: 0, textVersion: null, generating: false, settling: false, settled: false }
  }

  async function readNowContext(gameId, turnHint = 0) {
    const head = turnHint > 0 ? null : await readTurnHead(gameId)
    const turn = turnHint > 0 ? turnHint : head.turn
    if (turn > 0 && typeof tavern.getTurn === 'function') {
      const candidates = [turn]
      if (turn > 1) candidates.push(turn - 1)
      if (turn > 2) candidates.push(turn - 2)
      for (const t of candidates) {
        try {
          const snap = await tavern.getTurn({ gameId, turn: t })
          if (snap?.variables?.stat_data && typeof snap.variables.stat_data === 'object') {
            return extractAppointmentsNowContext(snap.variables.stat_data)
          }
        } catch {}
      }
      try {
        const first = await tavern.getTurn({ gameId, turn: 1 })
        if (first) {
          const preset = detectLinweiOpeningPreset({
            openingId: first.openingId,
            greetingIndex: first.greetingIndex,
            swipeId: first.swipeId,
            text: first.text,
            rawText: first.rawText,
            statData: first.variables?.stat_data || null,
          })
          if (preset === OPENING_PRESET_AFTERNOON_PHONE) {
            return extractAppointmentsNowContext(AFTERNOON_PHONE_FALLBACK_TIME)
          }
        }
      } catch {}
    }
    return extractAppointmentsNowContext(null)
  }

  async function readKeyForTurn(gameId, turn) {
    if (turn < 1 || typeof tavern.getTurn !== 'function') return null
    try {
      const snap = await tavern.getTurn({ gameId, turn })
      if (typeof snap?.textVersion === 'string' && snap.textVersion) return snap.textVersion
    } catch {}
    return null
  }

  async function loadAppointmentsAtMost(gameId, maxTurn) {
    if (maxTurn < 1) return createInitialAppointmentsState()

    if (typeof tavern.readOutput === 'function') {
      try {
        const rec = await tavern.readOutput({
          gameId,
          turn: maxTurn,
          plugin: APPOINTMENTS_PLUGIN_NAME,
          name: APPOINTMENTS_OUTPUT_NAME,
        })
        if (rec?.value && typeof rec.value === 'object') {
          return sanitizeAppointmentsState(rec.value)
        }
      } catch {}
      return createInitialAppointmentsState()
    }

    // 兜底：无 readOutput 的最小测试环境，按 (turn, textVersion) 回溯匹配
    const bucket = fallbackOutputs.get(gameId)
    if (!bucket || bucket.size === 0) return createInitialAppointmentsState()
    for (let t = maxTurn; t >= 1; t -= 1) {
      const key = (await readKeyForTurn(gameId, t)) || ''
      const hit = bucket.get(`${t}:${key}`)
      if (hit) return sanitizeAppointmentsState(hit)
    }
    return createInitialAppointmentsState()
  }

  async function commitAppointments(gameId, clean, { turn, textVersion } = {}) {
    const anchoredTurn = Math.max(1, Math.floor(Number(turn) || 1))
    let anchoredKey = typeof textVersion === 'string' && textVersion ? textVersion : null

    if (typeof tavern.publishOutput === 'function') {
      const saved = await tavern.publishOutput({
        gameId,
        turn: anchoredTurn,
        name: APPOINTMENTS_OUTPUT_NAME,
        value: clean,
      })
      if (typeof saved?.textVersion === 'string' && saved.textVersion) {
        anchoredKey = saved.textVersion
      }
    } else {
      if (!anchoredKey) anchoredKey = (await readKeyForTurn(gameId, anchoredTurn)) || ''
      let bucket = fallbackOutputs.get(gameId)
      if (!bucket) {
        bucket = new Map()
        fallbackOutputs.set(gameId, bucket)
      }
      bucket.set(`${anchoredTurn}:${anchoredKey}`, structuredClone(clean))
    }

    cache.set(gameId, { turn: anchoredTurn, textVersion: anchoredKey, state: clean })
    return { turn: anchoredTurn, textVersion: anchoredKey }
  }

  async function publishAppointments(gameId, state, reason = 'update', turn = null) {
    if (typeof tavern.publishState !== 'function') return
    const pendingCount = (state?.items || []).filter(item => item.status === 'pending').length
    try {
      await tavern.publishState({
        gameId,
        name: APPOINTMENTS_STATE_CHANNEL,
        data: {
          reason,
          ...(Number.isSafeInteger(turn) ? { turn } : {}),
          pendingCount,
          at: new Date().toISOString(),
        },
      })
    } catch {}
  }

  // 1. 仅向后台结算 Agent 注册约定工具（不污染前台工具列表）
  if (typeof tavern.settlementTool === 'function') {
    tavern.settlementTool({
      name: 'schedule_appointment',
      description:
        '管理陈言与林微之间带时间点的约定清单（add 新增 / complete 履约完成 / cancel 取消）。平时 0 调用，仅当本轮剧情明确立下新约定、修改/取消已有约定或完成履约时调用。',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['add', 'complete', 'cancel'],
            description: '操作类型：add 新增约定、complete 标记已完成、cancel 标记已取消',
          },
          id: {
            type: 'string',
            description: '约定短 ID（如 apt_1）；complete 或 cancel 时优先填写',
          },
          day: {
            type: 'integer',
            minimum: 1,
            description: '目标第几天（正整数）；add 时可填，省略时结合 dayOffset 或默认当天',
          },
          dayOffset: {
            type: 'integer',
            minimum: 0,
            description: '相对当前天数的偏移量（0=今天，1=明天）；add 且未填 day 时使用',
          },
          time: {
            type: 'string',
            description: '约定时间，24 小时制 HH:MM（如 18:30）；add 时必填',
          },
          title: {
            type: 'string',
            description: '简洁约定内容（如“街角咖啡馆喝手冲”）；add 时必填，complete/cancel 无 id 时用于匹配',
          },
          location: {
            type: 'string',
            description: '可选约定地点（如“街角咖啡馆”）',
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
          if (!res.duplicated && !res.alreadyDone) {
            await commitAppointments(gameId, res.state, {
              turn: targetTurn,
              textVersion: head.turn === targetTurn ? head.textVersion : null,
            })
            await publishAppointments(gameId, res.state, 'tool', targetTurn)
          }
          return {
            ok: true,
            id: res.id,
            status: res.status || res.appointment?.status || 'pending',
            duplicated: Boolean(res.duplicated),
            alreadyDone: Boolean(res.alreadyDone),
            message: res.message,
            appointment: res.appointment,
          }
        })
      },
    })
  }

  // 2. 仅向后台结算 Agent 注入当前活跃约定清单与简明纪律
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

  // 3. 前台 turnSection 自动到点提醒（远期 0 噪音，仅临近/到点/超时注入）
  if (typeof tavern.turnSection === 'function') {
    tavern.turnSection({
      name: 'linwei-appointments-reminder',
      position: 'after',
      async text({ gameId, turn, storyTurn }) {
        if (!gameId) return ''
        return withGameLock(gameId, async () => {
          const head = await readTurnHead(gameId)
          const logicalTurn =
            Number(storyTurn) > 0
              ? Math.floor(Number(storyTurn))
              : Number(turn) > 0
                ? Math.floor(Number(turn))
                : 0
          const activeTurn = logicalTurn > 0 ? logicalTurn : Math.max(1, head.turn)
          // 严格取 Turn <= activeTurn - 1 的已结算基线，绝不泄露重生成轮次旧版本的约定
          const baseTurn = Math.max(0, activeTurn - 1)
          const [state, nowContext] = await Promise.all([
            loadAppointmentsAtMost(gameId, baseTurn),
            readNowContext(gameId, baseTurn > 0 ? baseTurn : 1),
          ])
          return buildAppointmentTurnReminder(state, nowContext)
        })
      },
    })
  }

  // 4. 结算完成与时间线变化同步推送（回退 / 重生成 / 切换版本）
  if (typeof tavern.onTurnSettled === 'function') {
    tavern.onTurnSettled(payload => {
      const gameId = payload?.gameId
      if (!gameId) return
      withGameLock(gameId, async () => {
        cache.delete(gameId)
        const settledTurn = Math.max(1, Math.floor(Number(payload?.turn) || 1))
        const state = await loadAppointmentsAtMost(gameId, settledTurn)
        cache.set(gameId, {
          turn: settledTurn,
          textVersion: payload?.textVersion ?? null,
          state,
        })
        await publishAppointments(gameId, state, 'turn-settled', settledTurn)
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
        const state = await loadAppointmentsAtMost(gameId, targetTurn)
        await publishAppointments(gameId, state, `timeline-${payload?.kind || 'change'}`, targetTurn)
      }).catch(() => {})
    })
  }

  // 5. 状态栏查询 RPC：appointments:state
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
          if (!state) {
            state = await loadAppointmentsAtMost(gameId, targetTurn)
            if (isReadingHead) {
              cache.set(gameId, { turn: targetTurn, textVersion: head.textVersion, state })
            }
          }

          const nowContext = await readNowContext(gameId, targetTurn > 0 ? targetTurn : 1)
          const pending = sortAppointmentsChronologically(
            state.items.filter(item => item.status === 'pending'),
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
            allAppointments: state.items,
          }
        })
      })
    } catch {}
  }
}
