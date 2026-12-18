// 《同居女友（林微）· MVU》客户端常量、格式化工具、共享小组件与候选项缓存

const PLUGIN = 'linwei-mvu-controller'
const VIEW_ID = 'linwei-status-bar'
const MEDIA_WECHAT_KIND = `${PLUGIN}/wechat`
const MEDIA_MOMENT_KIND = `${PLUGIN}/moment`

const HOME_ROOMS = ['客厅沙发', '客厅画架', '开放厨房', '我的卧室', '林微卧室', '洗手间', '浴室']
const OUT_ROOMS = ['街角咖啡馆', '街区商店', '公司', '晚风游乐场']
const STAGES = [
  { idx: 1, name: '陌生合租', cap: 25 },
  { idx: 2, name: '渐渐熟络', cap: 55 },
  { idx: 3, name: '心照不宣', cap: 80 },
  { idx: 4, name: '正式恋爱', cap: 100 },
]
const CYCLE_PHASES = [
  { name: '生理期', days: 'D1-5', color: '#f87171' },
  { name: '卵泡期', days: 'D6-13', color: '#34d399' },
  { name: '排卵期', days: 'D14-16', color: '#f472b6' },
  { name: '黄体期', days: 'D17-24', color: '#60a5fa' },
  { name: '经前敏感', days: 'D25-28', color: '#fbbf24' },
]
const QUICK_EMOJIS = ['😊', '😳', '😂', '🥺', '🍵', '🎨', '❤️', '🙏']

function call(ui, action, args) {
  if (!ui || typeof ui.callHost !== 'function') {
    return Promise.reject(new Error('宿主未提供 callHost 接口'))
  }
  return ui.callHost(`${PLUGIN}/${action}`, args || {})
}

async function sendToMainChat(ui, gameId, text) {
  if (!ui || !gameId || !text) return
  if (typeof ui.submitInput === 'function') {
    try {
      await ui.submitInput({ gameId, text })
      return
    } catch {}
  }
  if (typeof ui.setInput === 'function') {
    try {
      ui.setInput({ gameId, text })
    } catch {}
  }
}

const str = (v, fallback) => (v === undefined || v === null || v === '' ? (fallback || '—') : String(v))

function displayGameTime(value) {
  const text = String(value || '').trim()
  const legacy = /^第\s*(\d+)\s*天(?:\s+(.+))?$/.exec(text)
  return legacy ? [gameDateLabel(Number(legacy[1])), legacy[2]].filter(Boolean).join(' · ') : text
}

function getStageTasks(stageIndex, tasks, currentDay) {
  const t = tasks || {}
  const idx = Number(stageIndex) || 1
  const dayNum = Math.max(1, Math.floor(Number(currentDay) || 1))
  if (idx === 1) {
    return [
      { label: '好感达标（≥25）', done: Boolean(t.好感达标), kind: 'code' },
      { label: `同居满 2 天（当前第 ${dayNum} 天）`, done: dayNum >= 2, kind: 'code' },
      { label: '破冰谈心', done: Boolean(t.破冰谈心), kind: 'llm' },
    ]
  }
  if (idx === 2) {
    return [
      { label: '好感达标（≥55）', done: Boolean(t.好感达标), kind: 'code' },
      { label: `同居满 4 天（当前第 ${dayNum} 天）`, done: dayNum >= 4, kind: 'code' },
      { label: '咖啡馆偶遇或约会', done: Boolean(t.咖啡馆偶遇或约会), kind: 'code' },
      { label: '真诚安抚烦恼', done: Boolean(t.真诚安抚烦恼), kind: 'llm' },
    ]
  }
  if (idx === 3) {
    return [
      { label: '好感达标（≥80）', done: Boolean(t.好感达标), kind: 'code' },
      { label: `同居满 7 天（当前第 ${dayNum} 天）`, done: dayNum >= 7, kind: 'code' },
      { label: '正式告白回应', done: Boolean(t.正式告白回应), kind: 'llm' },
    ]
  }
  return [{ label: '已进入正式恋爱自由日常', done: true, kind: 'code' }]
}

function getCycleSensationText(cyclePhase, legacySensation) {
  if (legacySensation && legacySensation !== '—') return String(legacySensation)
  if (cyclePhase === '生理期') return '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
  if (cyclePhase === '经前敏感') return '情绪略微脆弱，更需要温柔倾听'
  return '平稳'
}

function presenceMeta(context) {
  const presence = context?.presence || ''
  if (presence === '洗浴中') return { label: '洗浴中', cls: 'is-bath' }
  if (presence === '已入睡') return { label: '已入睡', cls: 'is-sleep' }
  return { label: '在线', cls: 'is-online' }
}

function SignalIcon() {
  return h('svg', { width: 13, height: 10, viewBox: '0 0 13 10', 'aria-hidden': true },
    h('rect', { x: 0, y: 7, width: 2.2, height: 3, rx: 0.6, fill: 'currentColor' }),
    h('rect', { x: 3.4, y: 5, width: 2.2, height: 5, rx: 0.6, fill: 'currentColor' }),
    h('rect', { x: 6.8, y: 2.5, width: 2.2, height: 7.5, rx: 0.6, fill: 'currentColor' }),
    h('rect', { x: 10.2, y: 0.5, width: 2.2, height: 9.5, rx: 0.6, fill: 'currentColor', opacity: 0.45 }))
}

function BatteryIcon() {
  return h('svg', { width: 18, height: 10, viewBox: '0 0 18 10', 'aria-hidden': true },
    h('rect', { x: 0.6, y: 1, width: 14.5, height: 8, rx: 2, fill: 'none', stroke: 'currentColor', strokeWidth: 1.1 }),
    h('rect', { x: 2.2, y: 2.6, width: 10.2, height: 4.8, rx: 1, fill: 'currentColor' }),
    h('rect', { x: 16, y: 3.2, width: 1.4, height: 3.6, rx: 0.6, fill: 'currentColor', opacity: 0.7 }))
}

function PolaroidPhotoCard({ photo, gameTime, location }) {
  const desc = String(photo || '').trim()
  if (!desc) return null
  const metaParts = [location ? String(location).trim() : '', displayGameTime(gameTime)].filter(Boolean)
  return h('div', { className: 'lw-polaroid', role: 'figure', 'aria-label': `文字照片：${desc}` },
    h('div', { className: 'lw-polaroid-head' },
      h('span', { className: 'lw-polaroid-label' }, '照片'),
      metaParts.length ? h('span', { className: 'lw-polaroid-meta' }, metaParts.join(' · ')) : null),
    h('div', { className: 'lw-polaroid-desc' }, desc))
}

function TaskList({ list }) {
  return h('div', { className: 'lw-task-list' },
    list.map((item, i) => h('div', { key: `t${i}`, className: 'lw-task-row ' + (item.done ? 'done' : 'todo') },
      h('span', { className: 'lw-task-left' },
        h('span', { className: 'lw-task-check' }, item.done ? '[✓]' : '[ ]'),
        h('span', { className: 'lw-task-label' }, item.label)),
      h('span', { className: 'lw-task-kind ' + (item.kind === 'code' ? 'lw-kind-code' : 'lw-kind-llm') },
        item.kind === 'code' ? '程序硬任务' : '剧情软任务'))))
}

function RoomGrid({ rooms, heroLoc, linweiLoc }) {
  const list = rooms.slice()
  if (rooms === OUT_ROOMS) {
    if (heroLoc && heroLoc !== '—' && !HOME_ROOMS.includes(heroLoc) && !list.includes(heroLoc)) list.push(heroLoc)
    if (linweiLoc && linweiLoc !== '—' && !HOME_ROOMS.includes(linweiLoc) && !list.includes(linweiLoc)) list.push(linweiLoc)
  }
  return h('div', { className: 'lw-room-grid' },
    list.map(room => {
      const isMe = heroLoc === room
      const isHer = linweiLoc === room
      const cls = isMe && isHer ? ' has-both' : isHer ? ' has-linwei' : isMe ? ' has-hero' : ''
      return h('div', { key: room, className: 'lw-room-cell' + cls },
        h('div', { className: 'lw-room-title' }, room),
        h('div', { className: 'lw-room-tags' },
          isMe ? h('span', { className: 'lw-rtag lw-rtag-me' }, '陈言') : null,
          isHer ? h('span', { className: 'lw-rtag lw-rtag-her' }, '林微') : null,
          !isMe && !isHer ? h('span', { className: 'lw-rtag lw-rtag-idle' }, '空闲') : null))
    }))
}

function OutfitTags({ text }) {
  const pieces = String(text || '').split(/[·、，,\/]/).map(s => s.trim()).filter(Boolean)
  const list = pieces.length ? pieces : ['未记录衣着']
  return h('div', { className: 'lw-outfit-tags' },
    list.map((piece, i) => h('span', { key: `o${i}`, className: 'lw-otag' }, piece)))
}

function computeAppointmentTiming(item) {
  if (item?.status === 'completed') {
    return { status: 'completed', label: '已完成' }
  }
  const status = item.timing || 'upcoming'
  return { status, label: { upcoming: '待办', due: item.time ? '已到点' : '当前时段', overdue: '已超时' }[status] }
}

// 与 appointments.mjs 的自然时段一致。明确凌晨时刻使用实际日历日，模糊深夜从当日 22 点起。
const periodHour = { 全天: 0, 清晨: 5, 上午: 8, 中午: 12, 下午: 14, 晚上: 18, 深夜: 22 }
function scheduleMinute(item) {
  const clock = /^(\d{1,2}):(\d{2})$/.exec(item.time || '')
  return clock ? Number(clock[1]) * 60 + Number(clock[2]) : (periodHour[item.period] ?? 24) * 60
}

function schedulePeriodLabel(item) {
  let { period } = item
  if (!period && item.time) {
    const minute = scheduleMinute(item)
    period = Object.keys(periodHour).findLast(key => minute >= periodHour[key] * 60)
  }
  if (period === '清晨') return '上午'
  // 工资按日期在跨日时结算，时间列统一用时段标签。
  if (period === '全天') return '深夜'
  return period || '—'
}

function scheduleItemKey(item) {
  const names = Array.isArray(item.participants) ? [...item.participants].sort() : []
  return JSON.stringify([Number(item.day), scheduleMinute(item), item.title, item.location, names])
}

function scheduleDays(scenes, appointments, heroRoutine = [], paydays = []) {
  const days = new Map()
  const seen = new Set()
  // 同一条记录同时出现在预告和约定中时保留约定的状态，不能只按时段去重。
  for (const [items, kind] of [[appointments, 'appointment'], [scenes, 'scene'], [heroRoutine, 'heroRoutine'], [paydays, 'payday']]) {
    for (const item of items) {
      if (!item) continue
      const day = Number(item.day)
      const identity = scheduleItemKey(item)
      if ((item.id && seen.has(item.id)) || seen.has(identity)) continue
      if (item.id) seen.add(item.id)
      seen.add(identity)
      if (!days.has(day)) days.set(day, { day, weekday: '', rows: [] })
      const group = days.get(day)
      group.weekday ||= item.weekday
      group.rows.push({ ...item, kind })
    }
  }
  const groups = [...days.values()].sort((a, b) => a.day - b.day)
  for (const group of groups) group.rows.sort((a, b) => scheduleMinute(a) - scheduleMinute(b))
  return groups
}

const agendaPeriods = ['上午', '中午', '下午', '傍晚', '晚上', '深夜']

function groupSchedulePeriods(rows) {
  const groups = new Map()
  for (const item of rows) {
    const label = schedulePeriodLabel(item)
    const slot = agendaPeriods.indexOf(label)
    // 同一天的凌晨和当晚属于两段不同的深夜，分别放在日期的开头和结尾。
    const earlyNight = label === '深夜' && scheduleMinute(item) < periodHour.清晨 * 60
    const order = earlyNight ? -1 : slot >= 0 ? slot : agendaPeriods.length
    const group = groups.get(order) || { order, rows: [] }
    group.rows.push(item)
    groups.set(order, group)
  }
  return [...groups.values()].sort((a, b) => a.order - b.order)
}

function renderScheduleItemRow(item, idx, periodSpan = 1) {
  const timing = item.kind === 'appointment' ? computeAppointmentTiming(item) : null
  const names = Array.isArray(item.participants) ? item.participants : []
  const workLocation = item.kind === 'heroRoutine' && item.title === '上班' ? '公司' : '—'
  return h('tr', { key: item.id || `sch_${idx}`, className: 'lw-appt-item' },
    periodSpan > 0 && h('th', { scope: 'rowgroup', rowSpan: periodSpan, className: 'lw-appt-time' }, schedulePeriodLabel(item)),
    h('td', null, names.length ? h('div', { className: 'lw-appt-people' }, names.map(name => {
      const person = name === '林微' ? ' is-linwei' : name === '陈言' ? ' is-chenyan' : ''
      return h('strong', { key: name, className: 'lw-appt-name' + person }, name)
    })) : '—'),
    h('td', null, item.location || workLocation),
    h('td', null,
      h('div', { className: 'lw-appt-title' }, item.title),
      timing && h('div', { className: 'lw-appt-badges' },
        h('span', { className: 'lw-appt-src is-appointment' }, '约定'),
        h('span', { className: `lw-appt-badge is-${timing.status}` }, timing.label))))
}

function scheduleFlow(days) {
  return days.map(({ day, weekday, rows }) => {
    const date = [gameDateLabel(day), weekday].filter(Boolean).join(' · ')
    return h('div', { key: day, className: 'lw-agenda-day' },
      h('div', { className: 'lw-agenda-date' }, date),
      h('table', { className: 'lw-appt-table', 'aria-label': date },
        h('colgroup', null,
          h('col', { className: 'lw-appt-col-time' }),
          h('col', { className: 'lw-appt-col-people' }),
          h('col', { className: 'lw-appt-col-place' }),
          h('col')),
        h('thead', null, h('tr', { className: 'lw-appt-head' },
          ['时间', '人物', '地点', '活动'].map(label => h('th', { key: label, scope: 'col' }, label)))),
        groupSchedulePeriods(rows).map(group => h('tbody', { key: group.order },
          group.rows.map((item, index) => renderScheduleItemRow(item, index, index === 0 ? group.rows.length : 0))))))
  })
}

function AppointmentList({ list = [], scenes = [], completedList = [], heroRoutine = [], paydays = [] }) {
  const completed = scheduleDays([], completedList)
  const completedRows = completed.flatMap(group => group.rows)
  const completedIds = new Set(completedRows.map(item => item.id).filter(Boolean))
  const completedKeys = new Set(completedRows.map(scheduleItemKey))
  const activeScenes = scenes.filter(item => item && !completedIds.has(item.id) && !completedKeys.has(scheduleItemKey(item)))
  const days = scheduleDays(activeScenes, list, heroRoutine, paydays)
  return h(React.Fragment, null,
    scheduleFlow(days),
    !days.length && !completed.length && h('div', { className: 'lw-appt-empty' }, '暂无日程'),
    completed.length > 0 && h('details', { className: 'lw-appt-done-details' },
      h('summary', { className: 'lw-appt-done-summary' },
        h('span', null, `已完成（${completedRows.length} 项）`),
        h('span', { className: 'lw-card-sub' }, '展开 / 收起')),
      scheduleFlow(completed)))
}

const WECHAT_CAND_CACHE_MAX = 30
const wechatCandidateCache = new Map()

function buildWechatCandidateCacheKey({ gameId, turn, textVersion, messagesLength } = {}) {
  const g = String(gameId || '')
  const t = Number.isFinite(Number(turn)) ? Math.floor(Number(turn)) : 0
  const v = String(textVersion || '')
  const m = Math.max(0, Math.floor(Number(messagesLength) || 0))
  return `${g}::${t}::${v}::${m}`
}

function readWechatCandidateCache(key) {
  if (!key) return null
  const entry = wechatCandidateCache.get(key)
  if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) return null
  return entry
}

function writeWechatCandidateCache(key, entry) {
  if (!key) return
  if (!entry || !Array.isArray(entry.candidates) || entry.candidates.length === 0) {
    wechatCandidateCache.delete(key)
    return
  }
  if (wechatCandidateCache.has(key)) wechatCandidateCache.delete(key)
  wechatCandidateCache.set(key, {
    candidates: entry.candidates,
    open: Boolean(entry.open),
    selectedIdx: Number.isInteger(entry.selectedIdx) ? entry.selectedIdx : -1,
  })
  while (wechatCandidateCache.size > WECHAT_CAND_CACHE_MAX) {
    const oldest = wechatCandidateCache.keys().next().value
    if (oldest === undefined) break
    wechatCandidateCache.delete(oldest)
  }
}

function clearWechatCandidateCache(key) {
  if (key === undefined) wechatCandidateCache.clear()
  else wechatCandidateCache.delete(key)
}

const CHAT_TEXTAREA_MAX_HEIGHT = 92
const CMT_TEXTAREA_MAX_HEIGHT = 76

function syncTextareaHeight(el, maxHeight = CHAT_TEXTAREA_MAX_HEIGHT) {
  if (!el || !el.style) return
  el.style.height = 'auto'
  const scrollH = Number(el.scrollHeight) || 0
  if (scrollH > 0) {
    const nextH = Math.min(maxHeight, scrollH)
    el.style.height = `${nextH}px`
    el.style.overflowY = scrollH > maxHeight ? 'auto' : 'hidden'
  } else {
    el.style.height = ''
    el.style.overflowY = 'hidden'
  }
}
