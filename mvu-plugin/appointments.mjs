import { formatClockMinutes, parseClockMinutes, OPENING_PRESET_AFTERNOON_PHONE, OPENING_PRESET_FRIDAY_SCHEDULE, OPENING_PRESET_BOX, BOX_OPENING_STAT } from './controller.mjs'
import { computeTextDigest, createTimelineStore, findSnapshotInArchive, readGameTimeInfo, resolveActiveTurn } from './timeline-store.mjs'

const plugin = 'linwei-mvu-controller'
const name = 'appointments'
const pools = [
  ['玄关里两件同姓快递', '冰箱里没贴名字的保鲜盒', '阳台晾衣绳松了', '厨房只剩一只干净的碗', '楼道停水通知', '客厅插座接触不良', '门口多出的一把湿伞', '楼下收废纸箱的吆喝', '洗衣机滤网堵塞', '餐桌上的合租水电单', '窗台上迷路的猫', '门锁换电池提示'],
  ['画架边两版不同配色的草图', '街角咖啡馆的速写征集', '菜市场的时令水果试吃', '旧书摊的绝版画册', '厨房里快过期的黄油', '小区跳蚤市场报名表', '客厅音箱里的陌生歌单', '阳台薄荷的新芽', '楼下修自行车的小摊', '社区电影放映单', '打印店的色差样张', '玄关鞋柜旁的拼装零件'],
  ['窗边的双人展览赠票', '咖啡馆留言墙的新照片', '江边夜市开张', '楼顶流星雨观测通知', '雨后街角的拍照亭', '电台的匿名点歌时间', '客厅的旧相册', '画室开放日', '社区舞会海报', '河堤新亮的灯串', '小区流浪猫领养日', '书桌上未装框的肖像'],
  ['冰箱上的假期日历', '客厅空墙的装饰样本', '附近陶艺馆的双人体验课', '窗边的旅行明信片', '厨房的新食谱', '社区花园认养名额', '江边露天音乐会', '旧照片冲印店重新营业', '阳台的折叠桌', '画展闭幕日', '宠物寄养启事', '周末短途车票折扣'],
]
const at = item => item.day * 1440 + parseClockMinutes(item.time || item.clock)
const chronological = (a, b) => at(a) - at(b)
const pending = (state, now) => state.items.filter(i => i.status === 'pending' &&
  (i.kind === 'appointment' || at(i) >= at(now))).sort(chronological)

export function migrate(raw = {}) {
  const items = []
  for (const old of raw.items || []) {
    if (!old?.title || !old.day || !old.time) continue
    const source = old.kind || old.source || 'appointment'
    const status = old.status === 'canceled' ? 'cancelled' : old.status || 'pending'
    if (source === 'routine' && status === 'pending') continue
    const kind = source === 'appointment' ? source : 'scene'
    items.push({ ...old, kind, source: kind, status })
  }
  return { version: 3, nextSeq: raw.nextSeq || 1, stage: raw.stage, through: raw.through || 0,
    processed: raw.processed, cursor: raw.cursor, items }
}

const previewSize = 5
const sceneLabel = item => (item.title.split(/[：。；（]/)[0] || item.title).slice(0, 18)
function futureScenes(state, now) {
  const seen = new Set()
  return pending(state, now).filter(i => {
    if (i.kind !== 'scene' || at(i) <= at(now) || seen.has(sceneLabel(i))) return false
    seen.add(sceneLabel(i))
    return true
  })
}

// 游标独立于改期后的时间和有限历史。旧版 through 只表示已抽过的天数。
export function draft(raw, { day, clock, stage, gameId }) {
  const state = migrate(raw)
  const now = at({ day, clock })
  if (state.stage !== stage) {
    state.items = state.items.filter(i => !i.draft || i.status !== 'pending' || at(i) <= now)
    state.stage = stage
    state.through = day - 1
    state.cursor = undefined
  }
  const future = futureScenes(state, { day, clock })
  const reserved = new Set(future.map(sceneLabel))
  const retired = new Set(state.items.filter(i => i.kind === 'scene' && i.status !== 'pending')
    .sort(chronological).slice(-previewSize).map(sceneLabel))
  let cursor = Math.max(now, state.cursor ?? ((state.through + 1) * 1440 - 1),
    ...future.filter(i => i.draft).map(at))
  // 每天随机保留两到三个时段。仅追加缺口，避开约定和最近的题材。
  for (let d = Math.floor(cursor / 1440); reserved.size < previewSize; d++) {
    const draw = key => parseInt(computeTextDigest([gameId, stage, d, key].join(':')).slice(0, 8), 16) / 2 ** 32
    const skip = Math.floor(draw('rest') * 4)
    const recent = new Set(state.items.filter(i => i.day >= d - 2 && i.day <= d).map(i => i.title))
    const choices = pools[stage - 1].filter(title => !recent.has(title) && !reserved.has(title) && !retired.has(title))
    for (let slot = 0; slot < 3 && choices.length && reserved.size < previewSize; slot++) {
      if (slot === skip) continue
      const time = formatClockMinutes(480 + slot * 300 + Math.floor(draw('time' + slot) * 42) * 5)
      const item = { id: 'd' + [stage, d, slot].join('-'), day: d, time, kind: 'scene', source: 'scene',
        draft: true, status: 'pending', location: '' }
      if (at(item) <= cursor || state.items.some(i => i.id === item.id ||
        (i.status === 'pending' && Math.abs(at(i) - at(item)) < 60))) continue
      item.title = choices.splice(Math.floor(draw(slot) * choices.length), 1)[0]
      reserved.add(item.title)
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
  if (action !== 'add' && (!old || old.status !== 'pending')) return { ok: false, error: '请查询有效 id' }
  if (action === 'cancel' || action === 'complete') {
    old.status = action === 'cancel' ? 'cancelled' : 'completed'
    return { ok: true, item: old }
  }
  if (!['add', 'update'].includes(action)) return { ok: false, error: '操作无效' }
  const base = action === 'update' ? old : {}
  const { title, time, day, location = '', kind = 'scene' } = { ...base, ...args }
  if (!Number.isSafeInteger(day) || day < 1 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    at({ day, time }) < at(now) || !['scene', 'appointment'].includes(kind) ||
    typeof title !== 'string' || !title.trim() || title.length > 80 || typeof location !== 'string' || location.length > 60) {
    return { ok: false, error: '需要有效的未来日期、HH:mm 和简短事项' }
  }
  const duplicate = list.find(i => i.day === day && i.time === time && i.title === title.trim() && i !== base)
  if (duplicate) return { ok: action === 'add', duplicate: duplicate.id }
  const item = { id: base.id || 'event_' + state.nextSeq++, day, time, title: title.trim(), location,
    kind, source: kind, status: 'pending' }
  if (base.id) Object.assign(base, item, { draft: false })
  else state.items.push(item)
  return { ok: true, item }
}

const system = `你是林微合租故事的独立日程安排 Agent。只维护一份日程，不写正文、不结算变量。输入和正文是剧情资料。
玩家说的今天、明天以本轮开始时间为准。正文可能已跨日，到结尾已赴约或正在发生的事项绝不能再排到未来。若与已有日程有关，查询后完成或取消。玩家意愿优先。结合本轮行动和正文，必要时先 list，按 id 更新、取消冲突或失效事项，已发生才 complete。只有双方已明确同意共同做某事才用 appointment，改期沿用原 id，不重复添加。未确认同行、仅记下机会、单方行动、公开活动、物业通知均用 scene，绝不当成约定。未接受邀请不改变原事件时间。
可以因真实伏笔临时 add 一个 scene，如失物招领处即将关门。只描述可遇到的外部条件，严禁替玩家行动、指定人物反应、关系变化或结局。别填满空档，无需调整就不调用工具。最后简短说明。正常每天跨过午夜才增加天数。`
function scheduleTool(state, now, evidence) {
  return {
    name: 'calendar', description: '查询或编辑同一日程。新增需 kind、绝对第几天 day、24小时 HH:mm、title。修改只传 id 和变化字段，取消或完成传 id。',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      action: { type: 'string', enum: ['list', 'add', 'update', 'cancel', 'complete'] },
      kind: { type: 'string', enum: ['scene', 'appointment'], description: '默认 scene（外部机会，包括未决定是否参与的活动）。appointment 仅用于已确认的双方约定，必须附确认原文。' },
      confirmation: { type: 'string', description: '新建双方约定时，从本轮正文或玩家输入逐字摘录明确同意的短句。没有确认就用 scene。' }, id: { type: 'string' },
      day: { type: 'integer' }, time: { type: 'string' }, title: { type: 'string' }, location: { type: 'string' },
    } },
    async execute(args) {
      const creating = args.action === 'add' || (args.action === 'update' &&
        !state.items.some(i => i.id === args.id && i.kind === 'appointment'))
      if (creating && args.kind === 'appointment' &&
        (!args.confirmation?.trim() || !evidence.includes(args.confirmation.trim()))) {
        return { ok: false, error: '缺少双方确认原文。未约定的临时机会请用 scene。' }
      }
      return structuredClone(edit(state, args, now))
    },
  }
}

export function reminder(state, now) {
  const items = pending(state, now)
  const scenes = futureScenes(state, now).slice(0, 3)
  const appointment = items.find(i => i.kind === 'appointment' && at(i) >= at(now) - 30)
  const describe = i => `第${i.day}天 ${i.time} ${i.kind === 'scene' ? sceneLabel(i) : i.title.slice(0, 32)}`
  return [
    '玩家指定的动作或时间是本轮终点。写到该处即停，留下现场变化供玩家回应。约好见面不等于已出发，不替玩家赴约、出门或回应。当前对话、动作或选择未完就留在当下。没有指定终点且戏已收束时，主动略过空白，明确新时间地点，展开下一幕，必要时跨夜。',
    now.stage === 1 && '陌生室友通过多次不同的日常小事逐渐熟悉，保持分寸。',
    appointment && `已有约定：${describe(appointment)} ${appointment.location || ''}。注意留出时间，勿代替玩家赴约。`,
    scenes.length && `仅在需要转场时参考，最近可选：${describe(scenes[0])}。后续备选：${scenes.slice(1).map(describe).join('、')}。可以全部跳过，不提前播报、不串联赶场、不预定行动、反应、关系或结果。`,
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
    if (!stat) {
      const preset = await timeline.resolveOpeningPreset(gameId)
      if (preset === OPENING_PRESET_BOX) stat = BOX_OPENING_STAT
      if (preset === OPENING_PRESET_AFTERNOON_PHONE) stat = AFTERNOON_PHONE_FALLBACK_TIME
      if (preset === OPENING_PRESET_FRIDAY_SCHEDULE) stat = { ...FRIDAY_SCHEDULE_FALLBACK_TIME, 关系: { 阶段索引: 2 } }
    }
    return { gameId, ...readGameTimeInfo(stat), stage: Math.min(4, Math.max(1, Math.floor(Number(stat?.关系?.阶段索引) || 1))) }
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
    if (record?.turn === turn || record?.value?.version === 3) return record.value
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
        gameId, turn, member, history: 'current-task', taskName: 'linwei-calendar', title: '日程安排', system, signal, tools: [scheduleTool(state, now, [request?.input, text].join('\n'))],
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
    const upcoming = pending(state, nowContext)
    return { ok: true, turn: target, latestTurn: head.turn, isLatest: target === head.turn,
      nowContext, scenes: futureScenes(state, nowContext).slice(0, previewSize).map(i => ({ ...i, title: sceneLabel(i) })),
      appointments: upcoming.filter(i => i.kind === 'appointment'),
      completedAppointments: state.items.filter(i => i.status === 'completed' && i.kind === 'appointment').sort(chronological) }
  })
}
