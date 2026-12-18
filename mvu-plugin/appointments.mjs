import { normalizeSceneLocation, parseClockMinutes, OPENING_PRESET_AFTERNOON_PHONE, OPENING_PRESET_FRIDAY_SCHEDULE, OPENING_PRESET_BOX, BOX_OPENING_STAT } from './controller.mjs'
import { computeTextDigest, createTimelineStore, findSnapshotInArchive, recordSnapshotInArchive, readGameTimeInfo } from './timeline-store.mjs'
import { creditedPaydays, gameCalendarStoryRule, gameDateLabel, monthlySalary, projectPayroll, yuan } from './economy.mjs'
import { calendarTaskContext } from './context.mjs'

const plugin = 'linwei-mvu-controller'
const name = 'appointments'
// 底稿只安排林微自己的生活。共同活动由日程成员按实际参与意愿记录。
// 开场给出的习惯是上午在客厅画稿、13:30 后去咖啡馆写生。
// 每个时段只列可搭话或共同选择的节点。阶段只改变题材，不预设玩家在场。
function slot(period, common, ...themes) {
  return { period, common, themes }
}
const weekdays = [
  slot('上午', [
    ['客厅画架', '试画窗边的光影'], ['客厅画架', '比较两版封面草图'],
    ['客厅画架', '给街景稿调色'], ['客厅画架', '挑选人物稿的表情'],
  ], ['客厅画架', '画合租屋的窗景'], ['客厅画架', '试画咖啡馆的招牌'],
  ['客厅画架', '给双人剪影上色'], ['客厅画架', '画情侣明信片草稿']),
  slot('下午', [
    ['街角咖啡馆', '速写街口的行人'], ['街角咖啡馆', '画橱窗里的倒影'],
    ['街角咖啡馆', '画吧台的人物速写'], ['街角咖啡馆', '写生窗外的花摊'],
  ], ['街角咖啡馆', '速写沿街店面'], ['街角咖啡馆', '画甜点小样'],
  ['街角咖啡馆', '速写靠窗的双人座'], ['街角咖啡馆', '画约会街景速写']),
]
const weekends = [
  slot('上午', [
    ['街区商店', '挑选当季水果'], ['文具店', '试用不同粗细的画笔'],
    ['开放厨房', '试做厚蛋烧'], ['面包店', '挑选早餐面包'],
  ], ['街区商店', '挑选厨房收纳盒'], ['开放厨房', '试烤黄油饼干'],
  ['花店', '挑选桌花'], ['家居店', '挑选成对的马克杯']),
  slot('下午', [
    ['江边步道', '画桥梁速写'], ['市立美术馆', '看插画展'],
    ['社区广场', '速写放风筝的人'], ['街区花园', '拍花草参考照'],
  ], ['社区书店', '翻看街区风物图册'], ['河堤', '画沿岸小店'],
  ['江边步道', '寻找画夕阳的取景点'], ['晚风游乐场', '画摩天轮明信片']),
]
const evening = slot('晚上', [
  ['开放厨房', '试做南瓜汤'], ['客厅沙发', '挑选晚间电影'],
  ['开放厨房', '调试凉面酱汁'], ['客厅画架', '挑选挂画的画框'],
], ['客厅', '比对置物架的摆放位置'], ['开放厨房', '试调水果茶'],
['客厅沙发', '挑选相册封面'], ['客厅', '挑选旅行照片做挂画'])

const people = item => Array.isArray(item.participants)
  ? [...new Set(item.participants.filter(p => typeof p === 'string').map(p => p.trim()).filter(Boolean))] : []
const heroWeekdayRoutine = [
  { time: '09:00', endTime: '12:00', period: '上午', title: '上班' },
  { time: '12:00', endTime: '13:00', period: '中午', title: '午休' },
  { time: '13:00', endTime: '17:00', period: '下午', title: '上班' },
  { time: '17:00', period: '傍晚', title: '下班' },
]
const weekendDays = ['周六', '周日']
export const heroRoutineText = '陈言的工作日程：周一至周五' + heroWeekdayRoutine
  .map(({ time, endTime, title }) => (endTime ? time + '–' + endTime : time) + ' ' + title).join('，') +
  '。空闲时间留给玩家决定。工时和午休只提供时间背景，不推定陈言的位置、行动或承诺。'

function weekdayOf(item, now) {
  const week = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const index = week.indexOf(now.weekday)
  return index < 0 ? '' : week[((index + item.day - now.day) % 7 + 7) % 7]
}
function projectHeroRoutine(days, now) {
  return [...new Set(days)].flatMap(day => {
    const weekday = weekdayOf({ day }, now)
    if (!weekday || weekendDays.includes(weekday)) return []
    return heroWeekdayRoutine.map((slot, index) => ({
      ...slot, id: 'hero-routine-' + day + '-' + index, day, weekday, participants: ['陈言'],
    })).filter(item => !expired(item, now))
  })
}

function projectPaydays({ nextDay, credit }, now) {
  const days = creditedPaydays(credit)
  return [...days, nextDay].map((day, index) => ({
    id: 'payday-' + day, day, weekday: weekdayOf({ day }, now), period: '全天',
    participants: ['陈言'], location: '银行卡',
    title: (index < days.length ? '工资已到账 ' : '预计工资到账 ') + yuan(monthlySalary),
  })).filter(item => !expired(item, now))
}
function describe(item, now) {
  const time = [gameDateLabel(item.day), weekdayOf(item, now), item.period, item.time].filter(Boolean).join(' ')
  return [time, item.location || '地点未定', people(item).join('、') || '参与者未记录', item.kind === 'scene' ? sceneLabel(item) : item.title].join('｜')
}
// day 是具体时刻所在的日历日。无具体时刻的深夜从 day 当晚开始。
const periods = ['清晨', '上午', '中午', '下午', '晚上', '深夜']
const hours = [5, 8, 12, 14, 18, 22, 29]
const aliases = new Map(Object.entries({ 早上: '上午', 早晨: '清晨', 一早: '清晨', 正午: '中午', 午后: '下午', 傍晚: '晚上', 夜晚: '晚上', 夜里: '深夜', 凌晨: '深夜' }))
const validTime = time => typeof time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)
function periodOf(time) {
  const hour = Number(time.slice(0, 2))
  return periods[hours.findIndex(h => h > hour) - 1] || '深夜'
}
function startDay(item) {
  return item.day - (item.time && item.time < '05:00' ? 1 : 0)
}
const start = item => startDay(item) * 1440 + hours[periods.indexOf(item.period)] * 60
function end(item) {
  if (item.endTime) return item.day * 1440 + parseClockMinutes(item.endTime)
  if (item.period === '全天') return (item.day + 1) * 1440
  return startDay(item) * 1440 + hours[periods.indexOf(item.period) + 1] * 60
}
const clockAt = now => now.day * 1440 + parseClockMinutes(now.clock)
const at = item => item.time ? item.day * 1440 + parseClockMinutes(item.time) : start(item)
const chronological = (a, b) => at(a) - at(b)
function timing(item, now) {
  const t = clockAt(now)
  if (t < at(item)) return 'upcoming'
  if (item.time ? t === at(item) : t < end(item)) return 'due'
  return 'overdue'
}
function expired(item, now) {
  const t = clockAt(now)
  if (item.kind !== 'appointment') {
    return item.time && !item.endTime ? t - at(item) > 90 : t >= end(item)
  }
  if (!item.time && item.period === '深夜' && t < end(item)) return false
  return item.day < now.day || t - (item.time ? at(item) : end(item)) > 240
}
const pending = (state, now) => state.items.filter(i => i.status === 'pending' && !expired(i, now)).sort(chronological)
const recentScenes = (items, now) => items.filter(i => i.kind === 'scene' && at(i) <= clockAt(now))

export function migrate(raw = {}) {
  const items = []
  for (const old of raw.items || []) {
    if (!old?.title || !old.day || (!periods.includes(old.period) && !validTime(old.time))) continue
    const source = old.kind || old.source || 'appointment'
    const status = old.status === 'canceled' ? 'cancelled' : old.status || 'pending'
    const kind = source === 'appointment' ? source : 'scene'
    const item = { ...old, kind, source: source === 'routine' ? source : kind, status,
      period: old.period || periodOf(old.time) }
    // 已确认约定和其他人物照常保留。旧职业的个人场景不再出现在待办中。
    if (status === 'pending' && kind === 'scene' && people(item).join() === '陈言' &&
        /跑单|送外卖|外卖单|配送单|骑手/.test(item.title)) item.status = 'archived'
    if (item.status === 'pending' && kind === 'scene' && (old.draft || source === 'routine')) {
      item.day = startDay(item)
      delete item.time
    }
    items.push(item)
  }
  const nextSeq = items.reduce((seq, i) => Math.max(seq, Number(/^event_(\d+)$/.exec(i.id)?.[1] || 0) + 1), raw.nextSeq || 1)
  return { version: 5, nextSeq, stage: raw.stage,
    cursor: raw.version === 5 ? raw.cursor : undefined, items }
}

const previewSize = 5
// 旧事件的解释可能预写剧情，前台只取短题，面板仍保留完整原文。
const sceneLabel = item => people(item).length ? item.title : item.title.split(/[：。；（]/)[0] || item.title
function futureScenes(state, now) {
  const seen = new Set()
  return pending(state, now).filter(i => {
    if (i.kind !== 'scene' || at(i) <= clockAt(now)) return false
    const key = JSON.stringify([i.title, i.location, people(i).sort()])
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function draft(raw, context) {
  const { day, clock, stage, gameId } = context
  const state = migrate(raw)
  const now = clockAt(context)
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
    state.cursor = undefined
  }
  // 迁移中若有多份已确认约定落在同一时段，保留原件交给玩家解决。
  const occupied = new Set()
  const priority = i => i.kind === 'appointment' ? 0 : i.draft || i.source === 'routine' ? 2 : 1
  state.items = state.items.sort((a, b) => priority(a) - priority(b)).filter(i => {
    if (i.status !== 'pending') return true
    if (occupied.has(start(i)) && i.kind !== 'appointment') return false
    occupied.add(start(i))
    return true
  })
  const future = futureScenes(state, { day, clock })
  const reserved = new Set(future.map(i => i.title))
  let missing = previewSize - future.length
  const retired = new Set(state.items.filter(i => i.kind === 'scene' && i.status !== 'pending')
    .sort(chronological).slice(-previewSize).map(sceneLabel))
  let cursor = Math.max(now, state.cursor ?? now,
    ...future.filter(i => i.draft).map(start))
  // 白天保留两个节点，部分晚上留白。仅追加缺口，避开约定和最近的题材。
  for (let d = Math.floor(cursor / 1440); missing > 0; d++) {
    const draw = key => parseInt(computeTextDigest([gameId, stage, d, key].join(':')).slice(0, 8), 16) / 2 ** 32
    const weekday = weekdayOf({ day: d }, context)
    const weekend = weekday ? ['周六', '周日'].includes(weekday) : [6, 0].includes(d % 7)
    const slots = [...(weekend ? weekends : weekdays)]
    if (draw('evening') < 0.6) slots.push(evening)
    const recent = new Set(state.items.filter(i => i.day >= d - 2 && i.day <= d).map(i => i.title))
    for (let slot = 0; slot < slots.length && missing > 0; slot++) {
      const { period, common, themes } = slots[slot]
      const item = { id: 'd' + [stage, d, slot].join('-'), day: d, period, kind: 'scene', source: 'scene',
        draft: true, status: 'pending' }
      if (start(item) <= cursor || occupied.has(start(item)) || state.items.some(i => i.id === item.id)) continue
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
      occupied.add(start(item))
      state.cursor = cursor = start(item)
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
  if (base.kind === 'appointment' && input.kind !== base.kind) return { ok: false, error: '不能将已确认约定改成个人计划' }
  const requested = aliases.get(args.period) || args.period
  const time = args.time ?? (requested && requested !== base.period ? undefined : base.time)
  const period = requested ?? (validTime(time) ? periodOf(time) : base.period)
  // 对“今晚深夜”补充凌晨时刻时保持原占位，显式 day 始终按日历日解释。
  let day = input.day
  if (args.day === undefined && period === '深夜' && base.period === period) {
    day = startDay(base) + (time && time < '05:00' ? 1 : 0)
  }
  const { title, location = '', kind = 'scene' } = input
  const participants = people(input)
  if (args.participants !== undefined && (!Array.isArray(args.participants) || !participants.length ||
    participants.length > 12 || args.participants.some(p => typeof p !== 'string' || !p.trim() || p.length > 30))) {
    return { ok: false, error: '参与者须为实际参与者姓名数组' }
  }
  if (action === 'add' && kind === 'scene' && (!participants.length || typeof location !== 'string' || !location.trim())) {
    return { ok: false, error: '临时日程需写明参与人和地点，资料不足时不要编造' }
  }
  if (!Number.isSafeInteger(day) || day < 1 || !periods.includes(period) ||
    (time !== undefined && time !== '' && (!validTime(time) || periodOf(time) !== period)) ||
    (time ? at({ day, time }) < clockAt(now) : end({ day, period }) <= clockAt(now)) ||
    !['scene', 'appointment'].includes(kind) || typeof title !== 'string' || !title.trim() ||
    title.length > 80 || typeof location !== 'string' || location.length > 60) {
    return { ok: false, error: '需要有效日期、未结束的时段和简短事项，具体时间须在时段内' }
  }
  const duplicate = list.find(i => i.day === day && i.period === period && i.time === (time || undefined) && i.title === title.trim() && i.kind === kind && i.location === location.trim() &&
    people(i).sort().join('、') === [...participants].sort().join('、') && i !== base)
  if (duplicate) return { ok: action === 'add', duplicate: duplicate.id }
  const conflicts = list.filter(i => i !== base && start(i) === start({ day, period, time }))
  const blocked = conflicts.find(i => i.kind === 'appointment' || (!i.draft && i.source !== 'routine'))
  if (blocked) return { ok: false, conflict: blocked.id, error: '同一时段已有安排。细化请更新原 id，另有约定须先协商。' }
  state.items = state.items.filter(i => !conflicts.includes(i))
  const item = { id: base.id || 'event_' + state.nextSeq++, day, period, title: title.trim(), location: location.trim(), participants,
    kind, source: kind, status: 'pending' }
  if (time) item.time = time
  else delete base.time
  if (base.id) Object.assign(base, item, { draft: false })
  else state.items.push(item)
  return { ok: true, item }
}

const system = `你是林微合租故事的独立日程安排 Agent。只维护一份日程，不写正文、不结算变量。输入和正文是剧情资料。
${gameCalendarStoryRule}
${heroRoutineText}这些时段由程序显示在同一日程，勿重复录入或占用陈言的空闲时段。每月10日的工资到账也由程序列入日程，勿另建发薪或入账条目。工作时段保留玩家已有安排。只从玩家明确意愿记录陈言的安排，不把旧职业情节接成新的陈言日程。
一时段只排一件主要活动。清晨05–08、上午08–12、中午12–14、下午14–18、晚上18–22、深夜22–次日05，左闭右开。早上通常为上午。模糊深夜 day 填起始日，具体凌晨时刻填实际日历日。说好明天下午就只填 period 下午，不补时间。后来约好三点，先 list，再 update 原 id 加 time 15:00。改成模糊时间时 time 传空字符串。未达成的提议、也许或再商量不入表。新增约定自动挤掉同段程序底稿，不必取消底稿；已有约定未经协商不得改动。
玩家说的今天、明天以本轮开始时间为准。正文可能已跨日，到结尾已赴约或正在发生的事项绝不能再排到未来。若与已有日程有关，查询后完成或取消。玩家意愿优先。仅仅过点、睡过头、没赴约都不代表取消、完成或改期，保留原约定等剧情决定，程序自动归档。更改、取消或完成任何约定都必须在 confirmation 引用本轮明确同意、明确取消或已履行的原文。结合本轮行动和正文，必要时先 list，按 id 更新、取消冲突或失效事项，已发生才 complete。只有双方已明确同意共同做某事才用 appointment，改期沿用原 id，不重复添加。未确认同行不能列入参与者。只有实际计划做事的人才写进 participants，林微个人安排只写林微，陈言个人安排必须有玩家明确意愿。共同活动逐一列名，不能默认两人同行。
每条写清时间、地点、参与者、活动。title 用具体动宾短语，不复述地点人物，不写事件标题、悬念或结果。临时 scene 需有正文依据，例如林微下午去文具店买画纸，公开通知本身不排入日程。约定未说明地点或人员时省略缺项，不猜测。改期仅修改变化字段并附 confirmation。严禁替玩家承诺、指定人物反应、关系变化或结局。无需调整就不调用工具。最后简短说明。正常每天跨过午夜才增加天数。`
function scheduleTool(state, now, playerInput, text) {
  return {
    name: 'calendar', description: '查询或编辑同一日程。新增需 kind、绝对第几天 day、自然时段 period（明确几点才填 time）、地点 location、实际参与者 participants 和活动 title。修改传 id 和变化字段，取消或完成传 id。涉及双方约定的写操作都要传 confirmation。',
    parameters: { type: 'object', additionalProperties: false, required: ['action'], properties: {
      action: { type: 'string', enum: ['list', 'add', 'update', 'cancel', 'complete'] },
      kind: { type: 'string', enum: ['scene', 'appointment'], description: '默认 scene（个人或临时生活安排）。appointment 仅用于已确认的双方约定，必须附确认原文。' },
      confirmation: { type: 'string', description: '新建、修改、取消、完成双方约定或增加陈言参与时，请逐字摘录本轮明确同意的原文。陈言个人安排仅引用玩家输入。' }, id: { type: 'string' },
      day: { type: 'integer' }, period: { type: 'string', description: periods.join('、') }, time: { type: 'string', description: '仅明确时填 HH:mm，取消具体时间填空字符串' }, title: { type: 'string', description: '具体活动，如采购日用品' },
      location: { type: 'string', description: '活动地点，如小区超市' },
      participants: { type: 'array', items: { type: 'string' }, description: '实际参与者姓名，如 ["林微"]，共同活动逐人列出' },
    } },
    async execute(args) {
      const base = ['update', 'cancel', 'complete'].includes(args.action) ? state.items.find(i => i.id === args.id) : null
      const binding = args.kind === 'appointment' && base?.kind !== 'appointment'
      const joins = people(args).includes('陈言') && !people(base || {}).includes('陈言')
      const evidence = (args.kind || base?.kind) === 'appointment' ? [playerInput, text] : [playerInput]
      const changingAgreement = base?.kind === 'appointment'
      if ((binding || joins || changingAgreement) && (!args.confirmation?.trim() || !evidence.some(s => s.includes(args.confirmation.trim())))) {
        return { ok: false, error: '缺少确认原文，请勿代替玩家参加或承诺。' }
      }
      return structuredClone(edit(state, args, now))
    },
  }
}

function workReminder(now) {
  if (normalizeSceneLocation(now.heroLocation) === '公司') return ''
  const work = projectHeroRoutine([now.day], now).find(item => item.title === '上班')
  return work ? `陈言${work.period}要上班。` : ''
}

export function reminder(state, now, { story = true } = {}) {
  const items = state ? pending(state, now) : []
  const scenes = state ? futureScenes(state, now).slice(0, 3) : []
  const appointments = items.filter(i => i.kind === 'appointment')
  const missed = appointments.filter(i => timing(i, now) === 'overdue')
  const due = appointments.filter(i => timing(i, now) === 'due')
  const appointment = appointments.find(i => timing(i, now) === 'upcoming')
  const recent = recentScenes(items, now)
  return [
    '现在是' + [gameDateLabel(now.day), now.weekday, now.clock].filter(Boolean).join(' ') + '。延续陈言的真实位置和已确认的约定。',
    workReminder(now),
    story && '玩家指定的动作或时间是本轮终点。写到该处即停，留下现场变化供玩家回应。当前对话、动作或选择未完就留在当下。没有指定终点且戏已收束时，可顺势推进时间或描写林微自己的活动。',
    '约好见面不等于已出发，陈言的去向和行动等玩家决定。没说好具体几点的约定只按时段描述，不擅自补时间。',
    story && now.stage === 1 && '陌生室友通过多次不同的日常小事逐渐熟悉，保持分寸。',
    missed.length && `可能错过约定：${missed.map(i => describe(i, now)).join('；')}。已超时，结合剧情和玩家意愿判断是否已履行、仍可赴约或商量延期，不擅自改期、不认定结果。`,
    due.length && `约定已到：${due.map(i => describe(i, now)).join("；")}。不替玩家赴约。`,
    appointment && `未来约定（未到，勿提前提醒或补具体时间）：${describe(appointment, now)}。注意留出时间，勿代替玩家赴约。`,
    recent.length && `当前时段普通日程：${recent.map(i => describe(i, now)).join('；')}。仅作背景，可以略过，不必补演。`,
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
  const activeArrangements = new Map()
  async function context(gameId, turn, stat, { settled = false } = {}) {
    const preset = !settled && (!stat || stat.时空?.累计天数 === 5) ? await timeline.resolveOpeningPreset(gameId) : null
    if (!stat) {
      if (preset === OPENING_PRESET_BOX) stat = BOX_OPENING_STAT
      if (preset === OPENING_PRESET_AFTERNOON_PHONE) stat = AFTERNOON_PHONE_FALLBACK_TIME
      if (preset === OPENING_PRESET_FRIDAY_SCHEDULE) stat = { ...FRIDAY_SCHEDULE_FALLBACK_TIME, 关系: { 阶段索引: 2 } }
    }
    const time = readGameTimeInfo(stat)
    const heroLocation = stat?.时空?.主角位置 ?? (turn <= 1 && preset === OPENING_PRESET_AFTERNOON_PHONE ? '公司' : undefined)
    return { gameId, ...time, heroLocation, date: gameDateLabel(time.day), payroll: projectPayroll(stat?.经济, time.day),
      stage: Math.min(4, Math.max(1, Math.floor(Number(stat?.关系?.阶段索引) || 1))) }
  }

  // 热更新会改写开场 initvar，令宿主按整段前缀计算的版本键失效。
  // 备份只认相同开场故事、玩家输入和正文。忽略开场隐藏初始化，保留各轮顺序。
  async function historyDigests(gameId, turn, previous) {
    const digests = new Map()
    let prefix = previous?.sourceDigest || ''
    for (let from = (previous?.turn || 0) + 1; from <= turn; from += 100) {
      const page = await tavern.readTranscript({ gameId, from, to: Math.min(turn, from + 99) })
      if (!page?.rows) return new Map()
      for (const row of page.rows) {
        if (row.turn < from || row.turn > turn) continue
        const raw = row.sourceText ?? row.text ?? ''
        const text = row.greeting ? raw.replace(/<initvar>[\s\S]*?<\/initvar>/gi, '').trim() : raw
        prefix = computeTextDigest(JSON.stringify([prefix, row.turn, row.role, text]))
        if (row.role === 'assistant') digests.set(row.turn, prefix)
      }
    }
    return digests
  }

  async function remember(gameId, turn, state) {
    if (!tavern.readTranscript || !tavern.saveGameData || !state.sourceDigest) return
    const data = await timeline.readGameData(gameId)
    if (!data.calendarHistory && !state.items.some(i => i.kind === 'appointment')) return
    // 前一轮版本键覆盖该楼及此前全部内容。正常推进只需读取新增楼层。
    const prior = data.calendarHistory?.turns?.findLast(t => t.turn === turn - 1)
    const previous = prior?.textVersion && prior.textVersion === await timeline.readTurnTextVersion(gameId, prior.turn) ? prior : null
    const digest = (await historyDigests(gameId, turn, previous)).get(turn)
    if (!digest || await timeline.readTurnTextVersion(gameId, turn) !== state.processed) return
    data.calendarHistory = recordSnapshotInArchive(data.calendarHistory, {
      turn, sourceDigest: digest, textVersion: state.processed, state,
    })
    await timeline.flushGameData(gameId)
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
    if (record?.turn === turn) return record.value
    const data = await timeline.readGameData(gameId)
    const lower = record?.turn || 0
    if (tavern.readTranscript && data.calendarHistory?.turns?.some(t => t.turn > lower && t.turn <= turn)) {
      try {
        const digests = await historyDigests(gameId, turn)
        const saved = await findSnapshotInArchive(data.calendarHistory, {
          maxTurn: turn, minTurnExclusive: lower, readSourceDigest: t => digests.get(t),
        })
        if (saved && saved.state.sourceDigest === await timeline.readTurnSourceDigest(gameId, saved.turn)) return saved.state
      } catch (error) { ctx.logger?.warn?.('读取日程备份失败', error) }
    }
    if (record?.value?.version >= 3) return record.value
    const legacy = await findSnapshotInArchive(data.appointmentsArchive, {
      maxTurn: turn, minTurnExclusive: record?.turn || 0,
      readSourceDigest: t => timeline.readTurnSourceDigest(gameId, t),
    })
    return legacy?.state || record?.value
  }

  async function scheduleContext({ gameId, turn, stat, settled = false, textVersion }) {
    const now = await context(gameId, turn, stat, { settled })
    const currentArrangement = () => settled ? activeArrangements.get(gameId)?.get(textVersion) : null
    const running = currentArrangement()
    let raw = await load(gameId, turn)
    const active = running || currentArrangement()
    if (active) {
      // 候选不重复请求日程 Agent。给同版的现有任务留出时间，超时只使用已确认的时空与作息。
      // 宿主的候选段落总预算为 30 秒。
      let timeout
      const finished = await Promise.race([
        active.then(() => true, () => false),
        new Promise(resolve => { timeout = setTimeout(() => resolve(false), 20_000) }),
      ]).finally(() => clearTimeout(timeout))
      if (!finished) return reminder(null, now, { story: false })
      raw = await load(gameId, turn)
    }
    return reminder(draft(raw, now), now, { story: !settled })
  }

  async function arrange({ gameId, turn, textVersion, text, variables }) {
    const anchor = { gameId, turn, textVersion }
    const signal = await tavern.versionSignal(anchor)
    if (signal.aborted) return
    const raw = await load(gameId, turn)
    // 编辑开场也会重新通知末轮。已核对前缀和当轮正文的快照无需再请模型安排一次。
    if (raw?.processedTurn === turn && (raw.processed === textVersion ||
        (raw.sourceDigest && raw.sourceDigest === await timeline.readTurnSourceDigest(gameId, turn)))) return
    const now = await context(gameId, turn, variables?.stat_data ?? await timeline.readTurnStatData(gameId, turn))
    const request = await tavern.getRequestContext({ gameId, turn })
    const previous = turn > 1 ? await tavern.getTurn({ gameId, turn: turn - 1 }) : null
    const start = await context(gameId, Math.max(1, turn - 1), previous?.variables?.stat_data)
    const baseline = draft(raw || draft(undefined, start), now)
    let state = structuredClone(baseline)
    if (signal.aborted) return
    let result
    try {
      result = await tavern.runTask({
        gameId, turn, member, history: 'current-task', taskName: 'linwei-calendar', title: '日程安排', signal, tools: [scheduleTool(state, now, request?.input || '', text)],
        ...calendarTaskContext({ system, start, now, previous: previous?.text, input: request?.input, text }),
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
    await tavern.publishOutput({ gameId, turn, name, textVersion, value: state })
    try { await remember(gameId, turn, state) }
    catch (error) { ctx.logger?.warn?.('写入日程备份失败', error) }
    await timeline.publishState({ gameId, channel: name, turn })
  }

  tavern.onTurnSettled?.(payload => {
    if (payload.greeting || !payload.text || !payload.textVersion) return
    const { gameId, textVersion } = payload
    const jobs = activeArrangements.get(gameId) ?? new Map()
    activeArrangements.set(gameId, jobs)
    if (jobs.has(textVersion)) return jobs.get(textVersion)
    // 模型只改本次任务的工作副本。串行处理连续轮，面板与前台读取不等待网络。
    const job = timeline.withGameLock(gameId, () => arrange(payload)).finally(() => {
      jobs.delete(textVersion)
      if (!jobs.size) activeArrangements.delete(gameId)
    })
    jobs.set(textVersion, job)
    return job
  })
  tavern.onTimelineChanged?.(({ gameId, turn, kind }) =>
    timeline.publishState({ gameId, channel: name, turn, reason: kind }))
  tavern.handle?.(plugin + '/appointments:state', async ({ gameId, turn }) => {
    const head = await timeline.readTurnHead(gameId)
    const target = turn > 0 ? Math.min(turn, head.turn) : head.turn
    const nowContext = await context(gameId, target, await timeline.readTurnStatData(gameId, Math.max(1, target)))
    const state = draft(await load(gameId, target), nowContext)
    const project = i => ({ ...i, ...(i.kind === 'appointment' ? { timing: timing(i, nowContext) } : {}), weekday: weekdayOf(i, nowContext), participants: people(i) })
    const upcoming = pending(state, nowContext)
    return { ok: true, turn: target, latestTurn: head.turn, isLatest: target === head.turn,
      nowContext, heroRoutine: projectHeroRoutine([nowContext.day, ...upcoming.map(i => i.day)], nowContext),
      paydays: projectPaydays(nowContext.payroll, nowContext),
      scenes: upcoming.filter(i => i.kind === 'scene' && at(i) > clockAt(nowContext)).map(project),
      recentScenes: recentScenes(upcoming, nowContext).map(project),
      appointments: upcoming.filter(i => i.kind === 'appointment').map(project),
      completedAppointments: state.items.filter(i => i.status === 'completed' && i.kind === 'appointment').sort(chronological).map(project) }
  })
  return scheduleContext
}
