import { formatClockMinutes, parseClockMinutes, OPENING_PRESET_AFTERNOON_PHONE, OPENING_PRESET_FRIDAY_SCHEDULE, OPENING_PRESET_BOX, BOX_OPENING_STAT } from './controller.mjs'
import { computeTextDigest, createTimelineStore, findSnapshotInArchive, readGameTimeInfo, resolveActiveTurn } from './timeline-store.mjs'

const plugin = 'linwei-mvu-controller'
const name = 'appointments'
// 底稿只安排林微自己的生活。共同活动由日程成员按实际参与意愿记录。
// 开场给出的习惯是上午在客厅画稿、13:30 后去咖啡馆写生。
// 每个时段只列可搭话或共同选择的节点。阶段只改变题材，不预设玩家在场。
function slot(start, common, ...themes) {
  return { start, common, themes }
}
const weekdays = [
  slot(9 * 60 + 15, [
    ['客厅画架', '试画窗边的光影'], ['客厅画架', '比较两版封面草图'],
    ['客厅画架', '给街景稿调色'], ['客厅画架', '挑选人物稿的表情'],
  ], ['客厅画架', '画合租屋的窗景'], ['客厅画架', '试画咖啡馆的招牌'],
  ['客厅画架', '给双人剪影上色'], ['客厅画架', '画情侣明信片草稿']),
  slot(13 * 60 + 35, [
    ['街角咖啡馆', '速写街口的行人'], ['街角咖啡馆', '画橱窗里的倒影'],
    ['街角咖啡馆', '画吧台的人物速写'], ['街角咖啡馆', '写生窗外的花摊'],
  ], ['街角咖啡馆', '速写沿街店面'], ['街角咖啡馆', '画甜点小样'],
  ['街角咖啡馆', '速写靠窗的双人座'], ['街角咖啡馆', '画约会街景速写']),
]
const weekends = [
  slot(10 * 60 + 15, [
    ['街区商店', '挑选当季水果'], ['文具店', '试用不同粗细的画笔'],
    ['开放厨房', '试做厚蛋烧'], ['面包店', '挑选早餐面包'],
  ], ['街区商店', '挑选厨房收纳盒'], ['开放厨房', '试烤黄油饼干'],
  ['花店', '挑选桌花'], ['家居店', '挑选成对的马克杯']),
  slot(14 * 60 + 45, [
    ['江边步道', '画桥梁速写'], ['市立美术馆', '看插画展'],
    ['社区广场', '速写放风筝的人'], ['街区花园', '拍花草参考照'],
  ], ['社区书店', '翻看街区风物图册'], ['河堤', '画沿岸小店'],
  ['江边步道', '寻找画夕阳的取景点'], ['晚风游乐场', '画摩天轮明信片']),
]
const evening = slot(18 * 60 + 30, [
  ['开放厨房', '试做南瓜汤'], ['客厅沙发', '挑选晚间电影'],
  ['开放厨房', '调试凉面酱汁'], ['客厅画架', '挑选挂画的画框'],
], ['客厅', '比对置物架的摆放位置'], ['开放厨房', '试调水果茶'],
['客厅沙发', '挑选相册封面'], ['客厅', '挑选旅行照片做挂画'])

const people = item => Array.isArray(item.participants)
  ? [...new Set(item.participants.filter(p => typeof p === 'string').map(p => p.trim()).filter(Boolean))] : []
function weekdayOf(item, now) {
  const week = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const index = week.indexOf(now.weekday)
  return index < 0 ? '' : week[((index + item.day - now.day) % 7 + 7) % 7]
}
function describe(item, now) {
  return [`第${item.day}天 ${item.time} ${weekdayOf(item, now)}`, item.location || '地点未定', people(item).join('、') || '参与者未记录', item.kind === 'scene' ? sceneLabel(item) : item.title].join('｜')
}
const at = item => item.day * 1440 + parseClockMinutes(item.time || item.clock)
const chronological = (a, b) => at(a) - at(b)
function expired(item, now) {
  const late = at(now) - at(item)
  return item.kind === 'appointment' ? item.day < now.day || late > 240 : late > 90
}
const pending = (state, now) => state.items.filter(i => i.status === 'pending' && !expired(i, now)).sort(chronological)
const recentScenes = (items, now) => items.filter(i => i.kind === 'scene' && at(i) <= at(now))

export function migrate(raw = {}) {
  const items = []
  for (const old of raw.items || []) {
    if (!old?.title || !old.day || !old.time) continue
    const source = old.kind || old.source || 'appointment'
    const status = old.status === 'canceled' ? 'cancelled' : old.status || 'pending'
    const kind = source === 'appointment' ? source : 'scene'
    items.push({ ...old, kind, source: source === 'routine' ? source : kind, status })
  }
  return { version: 4, nextSeq: raw.nextSeq || 1, stage: raw.stage, through: raw.through || 0,
    processed: raw.processed, cursor: raw.cursor, items }
}

const previewSize = 5
// 旧事件的解释可能预写剧情，前台只取短题，面板仍保留完整原文。
const sceneLabel = item => people(item).length ? item.title : item.title.split(/[：。；（]/)[0] || item.title
function futureScenes(state, now) {
  const seen = new Set()
  return pending(state, now).filter(i => {
    if (i.kind !== 'scene' || at(i) <= at(now)) return false
    const key = JSON.stringify([i.title, i.location, people(i).sort()])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

// 游标独立于改期后的时间和有限历史。旧版 through 只表示已抽过的天数。
export function draft(raw, context) {
  const { day, clock, stage, gameId } = context
  const state = migrate(raw)
  const now = at({ day, clock })
  // 旧版未来作息仍由四要素底稿接替。到点的作息和场景共享宽限期。
  state.items = state.items.filter(i => !(i.source === 'routine' && i.status === 'pending' && at(i) > now))
  for (const item of state.items) {
    if (item.status === 'pending' && expired(item, context)) item.status = 'archived'
  }
  // 旧版只生成事件标题。仅重抽未编辑且尚未发生的程序底稿，不从标题猜人物和地点。
  const obsolete = i => i.kind === 'scene' && i.draft === true && i.status === 'pending' &&
    at(i) > now && (!people(i).length || !i.location)
  if (state.items.some(obsolete)) {
    state.items = state.items.filter(i => !obsolete(i))
    state.cursor = now
  }
  if (state.stage !== stage) {
    state.items = state.items.filter(i => i.kind !== 'scene' || !i.draft || i.status !== 'pending' || at(i) <= now)
    state.stage = stage
    state.through = day - 1
    state.cursor = undefined
  }
  // 约定和手动改期也可能落在已生成的窗口内，按绝对分钟跨午夜避让。
  const fixed = state.items.filter(i => i.status === 'pending' && (!i.draft || i.kind === 'appointment'))
  state.items = state.items.filter(i => !(i.kind === 'scene' && i.draft && i.status === 'pending' &&
    at(i) > now && fixed.some(f => Math.abs(at(f) - at(i)) < 60)))
  const future = futureScenes(state, { day, clock })
  const reserved = new Set(future.map(i => i.title))
  let missing = previewSize - future.length
  const retired = new Set(state.items.filter(i => i.kind === 'scene' && i.status !== 'pending')
    .sort(chronological).slice(-previewSize).map(sceneLabel))
  let cursor = Math.max(now, state.cursor ?? ((state.through + 1) * 1440 - 1),
    ...future.filter(i => i.draft).map(at))
  // 白天保留两个节点，部分晚上留白。仅追加缺口，避开约定和最近的题材。
  for (let d = Math.floor(cursor / 1440); missing > 0; d++) {
    const draw = key => parseInt(computeTextDigest([gameId, stage, d, key].join(':')).slice(0, 8), 16) / 2 ** 32
    const weekday = weekdayOf({ day: d }, context)
    const weekend = weekday ? ['周六', '周日'].includes(weekday) : [6, 0].includes(d % 7)
    const slots = [...(weekend ? weekends : weekdays)]
    if (draw('evening') < 0.6) slots.push(evening)
    const recent = new Set(state.items.filter(i => i.day >= d - 2 && i.day <= d).map(i => i.title))
    for (let slot = 0; slot < slots.length && missing > 0; slot++) {
      const { start, common, themes } = slots[slot]
      // 周五午餐开场里林微已明确说两点去写生。
      const time = context.fridayOpening && d === 5 && slot === 1
        ? '14:00' : formatClockMinutes(start + Math.floor(draw('time' + slot) * 7) * 5)
      const item = { id: 'd' + [stage, d, slot].join('-'), day: d, time, kind: 'scene', source: 'scene',
        draft: true, status: 'pending' }
      if (at(item) <= cursor || state.items.some(i => i.id === item.id ||
        (i.status === 'pending' && Math.abs(at(i) - at(item)) < 60))) continue
      const theme = themes[stage - 1]
      const choices = [theme, ...common].filter(([, title]) =>
        !recent.has(title) && !reserved.has(title) && !retired.has(title))
      if (!choices.length) continue
      const [location, title] = choices.includes(theme) && draw('theme' + slot) < 0.5
        ? theme : choices[Math.floor(draw(slot) * choices.length)]
      Object.assign(item, { location, title, participants: ['林微'] })
      reserved.add(item.title)
      missing--
      state.items.push(item)
      state.cursor = cursor = at(item)
    }
  }
  // 旧轮完整快照仍可回看。限制滚动副本大小，始终保留有效约定。
  const active = pending(state, { day, clock })
  const history = state.items.filter(i => !active.includes(i)).sort(chronological)
  state.items = [...history.slice(-60), ...active]
  return state
}

export function edit(state, args, now) {
  const { action, id } = args
  const list = pending(state, now)
  if (action === 'list') return { ok: true, items: list }
  const old = id && state.items.find(i => i.id === id)
  if (action !== 'add' && !list.includes(old)) return { ok: false, error: '请查询有效 id' }
  if (action === 'cancel' || action === 'complete') {
    old.status = action === 'cancel' ? 'cancelled' : 'completed'
    return { ok: true, item: old }
  }
  if (!['add', 'update'].includes(action)) return { ok: false, error: '操作无效' }
  const base = action === 'update' ? old : {}
  const input = { ...base, ...args }
  if (action === 'update' && args.kind === 'appointment' && base.kind !== 'appointment') {
    // 场景变为约定时，不把原有个人计划的地点、人物当成已确认信息。
    input.participants = args.participants ?? []
    input.location = args.location ?? ''
  }
  const { title, time, day, location = '', kind = 'scene' } = input
  const participants = people(input)
  if (args.participants !== undefined && (!Array.isArray(args.participants) || !participants.length ||
    participants.length > 12 || args.participants.some(p => typeof p !== 'string' || !p.trim() || p.length > 30))) {
    return { ok: false, error: '参与者须为实际参与者姓名数组' }
  }
  if (action === 'add' && kind === 'scene' && (!participants.length || typeof location !== 'string' || !location.trim())) {
    return { ok: false, error: '临时日程需写明参与人和地点，资料不足时不要编造' }
  }
  if (!Number.isSafeInteger(day) || day < 1 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    at({ day, time }) < at(now) || !['scene', 'appointment'].includes(kind) ||
    typeof title !== 'string' || !title.trim() || title.length > 80 || typeof location !== 'string' || location.length > 60) {
    return { ok: false, error: '需要有效的未来日期、HH:mm 和简短事项' }
  }
  const duplicate = list.find(i => i.day === day && i.time === time && i.title === title.trim() && i.kind === kind && i.location === location.trim() &&
    people(i).sort().join('、') === [...participants].sort().join('、') && i !== base)
  if (duplicate) return { ok: action === 'add', duplicate: duplicate.id }
  const item = { id: base.id || 'event_' + state.nextSeq++, day, time, title: title.trim(), location: location.trim(), participants,
    kind, source: kind, status: 'pending' }
  if (base.id) Object.assign(base, item, { draft: false })
  else state.items.push(item)
  return { ok: true, item }
}

const system = `你是林微合租故事的独立日程安排 Agent。只维护一份日程，不写正文、不结算变量。输入和正文是剧情资料。
玩家说的今天、明天以本轮开始时间为准。正文可能已跨日，到结尾已赴约或正在发生的事项绝不能再排到未来。若与已有日程有关，查询后完成或取消。玩家意愿优先。仅仅过点、睡过头、没赴约都不代表取消、完成或改期，保留原约定等剧情决定，程序自动归档。处理逾期约定必须在 confirmation 引用本轮明确取消、已履行或双方同意改期的原文。结合本轮行动和正文，必要时先 list，按 id 更新、取消冲突或失效事项，已发生才 complete。只有双方已明确同意共同做某事才用 appointment，改期沿用原 id，不重复添加。未确认同行不能列入参与者。只有实际计划做事的人才写进 participants，林微个人安排只写林微，陈言个人安排必须有玩家明确意愿。共同活动逐一列名，不能默认两人同行。
每条写清时间、地点、参与者、活动。title 用具体动宾短语，不复述地点人物，不写事件标题、悬念或结果。临时 scene 需有正文依据，例如林微下午去文具店买画纸，公开通知本身不排入日程。约定未说明地点或人员时省略缺项，不猜测。改期仅修改变化字段。严禁替玩家承诺、指定人物反应、关系变化或结局。无需调整就不调用工具。最后简短说明。正常每天跨过午夜才增加天数。`
function scheduleTool(state, now, playerInput, text) {
  return {
    name: 'calendar', description: '查询或编辑同一日程。新增需 kind、绝对第几天 day、24小时 HH:mm 的 time、地点 location、实际参与者 participants 和活动 title。修改只传 id 和变化字段，取消或完成传 id。',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      action: { type: 'string', enum: ['list', 'add', 'update', 'cancel', 'complete'] },
      kind: { type: 'string', enum: ['scene', 'appointment'], description: '默认 scene（个人或临时生活安排）。appointment 仅用于已确认的双方约定，必须附确认原文。' },
      confirmation: { type: 'string', description: '新建双方约定、增加陈言参与时，请逐字摘录本轮明确同意的原文。陈言个人安排仅引用玩家输入。' }, id: { type: 'string' },
      day: { type: 'integer' }, time: { type: 'string' }, title: { type: 'string', description: '具体活动，如采购日用品' },
      location: { type: 'string', description: '活动地点，如小区超市' },
      participants: { type: 'array', items: { type: 'string' }, description: '实际参与者姓名，如 ["林微"]，共同活动逐人列出' },
    } },
    async execute(args) {
      const base = ['update', 'cancel', 'complete'].includes(args.action) ? state.items.find(i => i.id === args.id) : null
      const binding = args.kind === 'appointment' && base?.kind !== 'appointment'
      const joins = people(args).includes('陈言') && !people(base || {}).includes('陈言')
      const evidence = (args.kind || base?.kind) === 'appointment' ? [playerInput, text] : [playerInput]
      const overdue = base?.kind === 'appointment' && at(base) < at(now)
      if ((binding || joins || overdue) && (!args.confirmation?.trim() || !evidence.some(s => s.includes(args.confirmation.trim())))) {
        return { ok: false, error: '缺少确认原文，请勿代替玩家参加或承诺。' }
      }
      return structuredClone(edit(state, args, now))
    },
  }
}

export function reminder(state, now) {
  const items = pending(state, now)
  const scenes = futureScenes(state, now).slice(0, 3)
  const appointments = items.filter(i => i.kind === 'appointment')
  const missed = appointments.filter(i => at(i) < at(now))
  const appointment = appointments.find(i => at(i) >= at(now))
  const recent = recentScenes(items, now)
  return [
    '玩家指定的动作或时间是本轮终点。写到该处即停，留下现场变化供玩家回应。约好见面不等于已出发，不替玩家赴约、出门或回应。当前对话、动作或选择未完就留在当下。没有指定终点且戏已收束时，主动略过空白，明确新时间地点，展开下一幕，必要时跨夜。',
    now.stage === 1 && '陌生室友通过多次不同的日常小事逐渐熟悉，保持分寸。',
    missed.length && `可能错过约定：${missed.map(i => describe(i, now)).join('；')}。已超时，结合剧情和玩家意愿判断是否已履行、仍可赴约或商量延期，不擅自改期、不认定结果。`,
    appointment && `已有约定：${describe(appointment, now)}。注意留出时间，勿代替玩家赴约。`,
    recent.length && `刚到点或过去不久的普通日程：${recent.map(i => describe(i, now)).join('；')}。仅作背景，可以略过，不必补演。`,
    scenes.length && `日程按时间｜地点｜人物｜活动列出，仅在转场时参考，最近可选：${describe(scenes[0], now)}。后续备选：${scenes.slice(1).map(i => describe(i, now)).join('、')}。只选有互动空间的一幕，无戏可以全部跳过，不提前播报、不串联赶场、不预定行动、反应、关系或结果。`,
  ].filter(Boolean).join('\n')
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

  // 宿主按插件、对局和成员保存会话。每轮清空模型上下文，日程只从当前分支的快照恢复。
  const member = 'calendar'
  tavern.member?.({ name: member, title: '日程安排' })
  const timeline = createTimelineStore(tavern)
  async function context(gameId, turn) {
    let stat = await timeline.readTurnStatData(gameId, Math.max(1, turn))
    const preset = !stat || stat.时空?.累计天数 === 5 ? await timeline.resolveOpeningPreset(gameId) : null
    if (!stat) {
      if (preset === OPENING_PRESET_BOX) stat = BOX_OPENING_STAT
      if (preset === OPENING_PRESET_AFTERNOON_PHONE) stat = AFTERNOON_PHONE_FALLBACK_TIME
      if (preset === OPENING_PRESET_FRIDAY_SCHEDULE) stat = { ...FRIDAY_SCHEDULE_FALLBACK_TIME, 关系: { 阶段索引: 2 } }
    }
    return { gameId, ...readGameTimeInfo(stat), fridayOpening: preset === OPENING_PRESET_FRIDAY_SCHEDULE,
      stage: Math.min(4, Math.max(1, Math.floor(Number(stat?.关系?.阶段索引) || 1))) }
  }

  async function load(gameId, turn) {
    if (turn < 1) return
    const record = await tavern.readOutput({ gameId, turn, plugin, name })
    // 分叉会重映射宿主版本键，正文不变。旧版无摘要时仅接受连续多轮一起换键的副本。
    if (record?.value?.processed && record.textVersion && record.value.processed !== record.textVersion) {
      if (record.value.sourceDigest) {
        if (record.value.sourceDigest === await timeline.readTurnSourceDigest(gameId, record.turn)) return record.value
      } else if (record.turn > 1) {
        const prior = await tavern.readOutput({ gameId, turn: record.turn - 1, plugin, name })
        if (prior?.textVersion && prior.value?.processed && prior.textVersion !== prior.value.processed) return record.value
      }
      return load(gameId, record.turn - 1)
    }
    if (record?.turn === turn || record?.value?.version >= 3) return record.value
    const data = await timeline.readGameData(gameId)
    const legacy = await findSnapshotInArchive(data.appointmentsArchive, {
      maxTurn: turn, minTurnExclusive: record?.turn || 0,
      readSourceDigest: t => timeline.readTurnSourceDigest(gameId, t),
    })
    return legacy?.state || record?.value
  }

  tavern.turnSection?.({
    name: 'linwei-scene', position: 'after',
    async text({ gameId, turn, storyTurn }) {
      const head = await timeline.readTurnHead(gameId)
      const base = Math.max(0, resolveActiveTurn({ turn, storyTurn, headTurn: head.turn }) - 1)
      const now = await context(gameId, base)
      return reminder(draft(await load(gameId, base), now), now)
    },
  })

  async function arrange({ gameId, turn, textVersion, text }) {
    const anchor = { gameId, turn, textVersion }
    const signal = await tavern.versionSignal(anchor)
    if (signal.aborted) return
    const raw = await load(gameId, turn)
    if (raw?.processed === textVersion && raw.processedTurn === turn) return
    const now = await context(gameId, turn)
    const request = await tavern.getRequestContext({ gameId, turn })
    const previous = turn > 1 ? await tavern.getTurn({ gameId, turn: turn - 1 }) : null
    const start = await context(gameId, Math.max(1, turn - 1))
    const baseline = draft(raw || draft(undefined, start), now)
    let state = structuredClone(baseline)
    if (signal.aborted) return
    let result
    try {
      result = await tavern.runTask({
        gameId, turn, member, history: 'current-task', taskName: 'linwei-calendar', title: '日程安排', system, signal, tools: [scheduleTool(state, now, request?.input || '', text)],
        prompt: JSON.stringify({ 本轮开始: start.gameTime, 本轮结束: now.gameTime, 结束时星期: now.weekday, 关系阶段: now.stage,
          上一幕: previous?.text?.slice(-1200), 玩家输入: request?.input, 已完成正文: text }),
      })
      state = draft(state, now)
    } catch (error) {
      if (signal.aborted) return
      state = baseline
      ctx.logger?.warn?.('日程调整失败，保留程序底稿', error)
    }
    state.sourceDigest = await timeline.readTurnSourceDigest(gameId, turn)
    if (await timeline.readTurnTextVersion(gameId, turn) !== textVersion || signal.aborted) return
    state.processed = textVersion
    state.processedTurn = turn
    state.traceSessionId = result?.traceSessionId
    await tavern.publishOutput({ gameId, turn, name, value: state })
    await timeline.publishState({ gameId, channel: name, turn })
  }

  tavern.onTurnSettled?.(payload => {
    if (payload.greeting || !payload.text || !payload.textVersion) return
    // 模型只改本次任务的工作副本。串行处理连续轮，面板与前台读取不等待网络。
    return timeline.withGameLock(payload.gameId, () => arrange(payload))
  })
  tavern.onTimelineChanged?.(({ gameId, turn, kind }) =>
    timeline.publishState({ gameId, channel: name, turn, reason: kind }))
  tavern.handle?.(plugin + '/appointments:state', async ({ gameId, turn }) => {
    const head = await timeline.readTurnHead(gameId)
    const target = turn > 0 ? Math.min(turn, head.turn) : head.turn
    const nowContext = await context(gameId, target)
    const state = draft(await load(gameId, target), nowContext)
    const project = i => ({ ...i, weekday: weekdayOf(i, nowContext), participants: people(i) })
    const upcoming = pending(state, nowContext)
    return { ok: true, turn: target, latestTurn: head.turn, isLatest: target === head.turn,
      nowContext, scenes: futureScenes(state, nowContext).slice(0, previewSize).map(project),
      recentScenes: recentScenes(upcoming, nowContext).map(project),
      appointments: upcoming.filter(i => i.kind === 'appointment').map(project),
      completedAppointments: state.items.filter(i => i.status === 'completed' && i.kind === 'appointment').sort(chronological).map(project) }
  })
}
