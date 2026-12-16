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

function parseMinutes(clockText) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(clockText || '').trim())
  if (!m) return 12 * 60
  return Math.max(0, Math.min(23, Number(m[1]))) * 60 + Math.max(0, Math.min(59, Number(m[2])))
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

function parseScheduleRows(summaryText, clockText) {
  const nowMin = parseMinutes(clockText)
  const parts = String(summaryText || '').split(/[；;]/).map(s => s.trim()).filter(Boolean)
  let activeLabel = '当前时段'
  const rows = parts.map((part, idx) => {
    const rangeMatch = /^(\d{1,2}:\d{2})\s*[-–—~]\s*(\d{1,2}:\d{2})\s+(.+)$/.exec(part)
    const afterMatch = /^(\d{1,2}:\d{2})后\s+(.+)$/.exec(part)
    let timeText = '全天'
    let desc = part
    let isNow = false
    if (rangeMatch) {
      timeText = `${rangeMatch[1]}-${rangeMatch[2]}`
      desc = rangeMatch[3]
      isNow = nowMin >= parseMinutes(rangeMatch[1]) && nowMin < parseMinutes(rangeMatch[2])
    } else if (afterMatch) {
      timeText = `${afterMatch[1]}后`
      desc = afterMatch[2]
      isNow = nowMin >= parseMinutes(afterMatch[1]) || nowMin < 7 * 60
    }
    if (isNow) activeLabel = timeText
    return { key: `s${idx}`, timeText, desc, isNow }
  })
  return { rows, activeLabel }
}

function getCycleSensationText(cyclePhase, legacySensation) {
  if (legacySensation && legacySensation !== '—') return String(legacySensation)
  if (cyclePhase === '生理期') return '小腹微凉有点怕冷，偏爱热饮与安静陪伴'
  if (cyclePhase === '经前敏感') return '情绪略微脆弱，更需要温柔倾听'
  return '平稳'
}

function presenceMeta(context) {
  const reason = context?.unavailableReason || ''
  if (reason === '洗浴中') return { label: '洗浴中', cls: 'is-bath' }
  if (reason === '已入睡') return { label: '已入睡', cls: 'is-sleep' }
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

function CameraGlyph() {
  return h('svg', { width: 11, height: 10, viewBox: '0 0 14 12', fill: 'none', 'aria-hidden': true },
    h('path', {
      d: 'M1.5 3.4C1.5 2.74 2.04 2.2 2.7 2.2H4.1L4.9 1.2H9.1L9.9 2.2H11.3C11.96 2.2 12.5 2.74 12.5 3.4V9.6C12.5 10.26 11.96 10.8 11.3 10.8H2.7C2.04 10.8 1.5 10.26 1.5 9.6V3.4Z',
      stroke: 'currentColor',
      strokeWidth: 1.15,
      strokeLinejoin: 'round',
    }),
    h('circle', { cx: 7, cy: 6.5, r: 2.1, stroke: 'currentColor', strokeWidth: 1.15 }))
}

function PolaroidPhotoCard({ photo, gameTime, location, variant }) {
  const desc = String(photo || '').trim()
  if (!desc) return null
  const tagLabel = variant === 'moment' ? '📷 随手拍' : '📷 实拍'
  return h('div', { className: 'lw-polaroid', role: 'figure', 'aria-label': `文字照片：${desc}` },
    h('div', { className: 'lw-polaroid-frame' },
      h('span', { className: 'lw-vf-c tl', 'aria-hidden': true }),
      h('span', { className: 'lw-vf-c tr', 'aria-hidden': true }),
      h('span', { className: 'lw-vf-c bl', 'aria-hidden': true }),
      h('span', { className: 'lw-vf-c br', 'aria-hidden': true }),
      h('div', { className: 'lw-polaroid-top' },
        h('span', { className: 'lw-polaroid-tag' }, h(CameraGlyph), h('span', null, tagLabel)),
        h('span', { className: 'lw-polaroid-film' }, '35mm')),
      h('div', { className: 'lw-polaroid-desc' }, desc)),
    h('div', { className: 'lw-polaroid-chin' },
      h('span', { className: 'lw-polaroid-loc' }, location ? `📍 ${location}` : 'INSTANT · FILM'),
      h('span', null, gameTime || '')))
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

function parseApptClockMins(clockText) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(clockText || '').trim())
  if (!m) return 12 * 60
  return Math.max(0, Math.min(23, Number(m[1]))) * 60 + Math.max(0, Math.min(59, Number(m[2])))
}

function computeAppointmentTiming(item, nowDay, nowClock) {
  if (item?.status === 'completed') {
    return { status: 'completed', diffMinutes: 0, label: '已完成' }
  }
  const targetDay = Math.max(1, Math.floor(Number(item?.day) || 1))
  const curDay = Math.max(1, Math.floor(Number(nowDay) || 1))
  const diff = (targetDay - 1) * 1440 + parseApptClockMins(item?.time) - ((curDay - 1) * 1440 + parseApptClockMins(nowClock))
  if (diff > 30) return { status: 'upcoming', diffMinutes: diff, label: '待办' }
  if (diff > 0) return { status: 'approaching', diffMinutes: diff, label: '即将到点' }
  if (diff >= -60) return { status: 'due', diffMinutes: diff, label: '已到点' }
  return { status: 'overdue', diffMinutes: diff, label: '已超时' }
}

function renderScheduleItemRow(item, idx, nowDay, nowClock) {
  const timing = computeAppointmentTiming(item, nowDay, nowClock)
  const st = timing.status || 'upcoming'
  const isRoutine = item?.source === 'routine' || String(item?.id || '').startsWith('rt_')
  const srcLabel = isRoutine ? '日常' : '约定'
  const srcCls = isRoutine ? 'is-routine' : 'is-appointment'
  return h('li', { key: item.id || `sch_${idx}`, className: `lw-appt-item is-${st}` },
    h('div', { className: 'lw-appt-row' },
      h('span', { className: 'lw-appt-time' }, `第 ${item.day} 天 ${item.time}`),
      h('span', { className: 'lw-appt-badges' },
        h('span', { className: `lw-appt-src ${srcCls}` }, srcLabel),
        h('span', { className: `lw-appt-badge is-${st}` }, timing.label))),
    h('div', { className: 'lw-appt-title' }, String(item.title || '')),
    item.location ? h('div', { className: 'lw-appt-loc' }, `📍 ${item.location}`) : null)
}

function AppointmentList({ list, completedList, nowDay, nowClock }) {
  const items = Array.isArray(list) ? list.filter(Boolean) : []
  const completed = Array.isArray(completedList) ? completedList.filter(Boolean) : []
  if (items.length === 0 && completed.length === 0) {
    return h('div', { className: 'lw-appt-empty' }, '暂无日程与约定')
  }
  return h(React.Fragment, null,
    items.length === 0
      ? h('div', { className: 'lw-appt-empty' }, '当前暂无待办日程与约定')
      : h('ul', { className: 'lw-appt-list' },
          items.map((item, idx) => renderScheduleItemRow(item, idx, nowDay, nowClock))),
    completed.length > 0
      ? h('details', { className: 'lw-appt-done-details' },
          h('summary', { className: 'lw-appt-done-summary' },
            h('span', null, `已完成（${completed.length} 项）`),
            h('span', { className: 'lw-card-sub' }, '展开 / 收起')),
          h('ul', { className: 'lw-appt-list lw-appt-done-list' },
            completed.map((item, idx) => renderScheduleItemRow(item, idx, nowDay, nowClock))))
      : null)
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
