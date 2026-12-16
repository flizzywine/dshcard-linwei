import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createInitialAppointmentsState,
  ensureDailyRoutines,
  ensureRoutineWindow,
  isWeekendDay,
  normalizeClockTime,
  toTotalMinutes,
  evaluateAppointmentTiming,
  isActivePendingAppointment,
  applyAppointmentTool,
  queryScheduleRead,
  buildAppointmentTurnReminder,
  buildAppointmentSettlementSection,
  computeScheduleWaterLevel,
  resolveActiveScheduleStream,
  sanitizeAppointmentsState,
  isDeprecatedRoutine,
  isDeprecatedSleepRoutine,
  WEEKDAY_ROUTINE_TEMPLATES,
  WEEKEND_ROUTINE_TEMPLATES,
  APPOINTMENTS_PLUGIN_NAME,
  APPOINTMENTS_STATE_CHANNEL,
  SCHEDULE_SOURCE_ROUTINE,
  SCHEDULE_SOURCE_PLAN,
  SCHEDULE_SOURCE_APPOINTMENT,
} from '../mvu-plugin/appointments.mjs'
import * as appointmentsModule from '../mvu-plugin/appointments.mjs'
import { OPENING_PRESET_FRIDAY_SCHEDULE } from '../mvu-plugin/controller.mjs'
import * as linweiPlugin from '../mvu-plugin/index.mjs'

test('统一日程高剧情密度节点自动铺设：区分工作日与周末（每天 3 个剧情节点），跨天预铺窗口与幂等不复活', () => {
  // 工作日（第 1 天 周一）vs 周末（第 6 天 周六）
  assert.equal(isWeekendDay(1), false)
  assert.equal(isWeekendDay(5), false)
  assert.equal(isWeekendDay(6), true)
  assert.equal(isWeekendDay(7), true)
  assert.equal(WEEKDAY_ROUTINE_TEMPLATES.length, 3)
  assert.equal(WEEKEND_ROUTINE_TEMPLATES.length, 3)

  let state = createInitialAppointmentsState()
  const weekdayRes = ensureDailyRoutines(state, 1)
  state = weekdayRes.state
  assert.equal(weekdayRes.added.length, 3)
  assert.ok(state.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.time === '14:00' && i.title === '街角咖啡馆写生' && i.location === '街角咖啡馆'))
  assert.ok(state.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.time === '18:30' && i.title === '开放厨房做晚饭' && i.location === '开放厨房'))
  assert.ok(state.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.time === '21:00' && i.title === '客厅画架收尾插画稿' && i.location === '客厅画架'))
  for (const banned of ['睡觉', '洗澡', '画稿', '午饭']) {
    assert.equal(state.items.some(i => i.day === 1 && i.title === banned), false, `工作日剧情节点不应包含无戏打卡琐事「${banned}」`)
  }

  const weekendRes = ensureDailyRoutines(state, 6)
  state = weekendRes.state
  assert.equal(weekendRes.added.length, 3)
  assert.ok(state.items.some(i => i.day === 6 && i.time === '10:00' && i.title === '街区商店采买早午餐食材' && i.location === '街区商店'))
  assert.ok(state.items.some(i => i.day === 6 && i.time === '14:30' && i.title === '街角咖啡馆午后采风写生' && i.location === '街角咖啡馆'))
  assert.ok(state.items.some(i => i.day === 6 && i.time === '18:30' && i.title === '开放厨房做晚饭' && i.location === '开放厨房'))
  for (const banned of ['睡觉', '洗澡', '睡懒觉/早餐', '简单午饭']) {
    assert.equal(state.items.some(i => i.day === 6 && i.title === banned), false, `周末剧情节点不应包含无戏打卡琐事「${banned}」`)
  }

  // 1) update 改期/改地点一条日常（第 1 天 14:00 写生 -> 推迟到 15:30 阳台写生）
  const updRes = applyAppointmentTool(
    state,
    { action: 'update', id: 'rt_d1_cafe', time: '15:30', location: '客厅阳台', title: '阳台水彩写生' },
    { day: 1, clock: '13:45' },
  )
  assert.equal(updRes.ok, true)
  assert.equal(updRes.item.time, '15:30')
  assert.equal(updRes.item.location, '客厅阳台')
  assert.equal(updRes.item.title, '阳台水彩写生')
  assert.equal(updRes.item.source, SCHEDULE_SOURCE_ROUTINE)
  state = updRes.state

  // 2) complete 完成一条日常（21:00 客厅画架收尾插画稿）
  const compRes = applyAppointmentTool(state, { action: 'complete', id: 'rt_d1_night_draw' }, { day: 1, clock: '21:30' })
  assert.equal(compRes.ok, true)
  assert.equal(compRes.status, 'completed')
  state = compRes.state

  // 3) delete 放弃一条日常（18:30 开放厨房做晚饭）
  const delRes = applyAppointmentTool(state, { action: 'delete', id: 'rt_d1_dinner' }, { day: 1, clock: '17:00' })
  assert.equal(delRes.ok, true)
  assert.equal(delRes.status, 'cancelled')
  state = delRes.state

  // 4) 再次反复触发 ensureDailyRoutines(state, 1) 与 ensureRoutineWindow(state, 1)：绝不覆盖改期项、绝不复活已取消/已完成项
  const reSeeded = ensureDailyRoutines(state, 1)
  assert.equal(reSeeded.added.length, 0)
  const reWindow = ensureRoutineWindow(reSeeded.state, 1)
  assert.equal(reWindow.added.length, 0, '第 1 天与第 2 天均已铺设，重复调用窗口预铺应严格幂等')
  const cafeItem = reWindow.state.items.find(i => i.id === 'rt_d1_cafe')
  const nightDrawItem = reWindow.state.items.find(i => i.id === 'rt_d1_night_draw')
  const dinnerItem = reWindow.state.items.find(i => i.id === 'rt_d1_dinner')
  assert.equal(cafeItem.time, '15:30')
  assert.equal(cafeItem.title, '阳台水彩写生')
  assert.equal(nightDrawItem.status, 'completed')
  assert.equal(dinnerItem.status, 'cancelled')
  assert.equal(reWindow.state.items.filter(i => i.day === 1).length, 3)
  assert.equal(reWindow.state.items.filter(i => i.day === 2).length, 3, 'ensureRoutineWindow 应自动预铺明天（第 2 天）节点')
})

test('后台完整 CRUD（list/add/update/complete/cancel/delete）、前瞻注入、routine 超时淡出与重叠去重', () => {
  const nowCtx = { day: 4, clock: '14:30' }
  let state = createInitialAppointmentsState()

  // 1) add（绝对 day + 可选 location + 自动补零）
  const r1 = applyAppointmentTool(
    state,
    { action: 'add', day: 4, time: '18:30', title: '一起吃晚饭', location: '开放厨房' },
    nowCtx,
  )
  assert.equal(r1.ok, true)
  assert.equal(r1.duplicated, false)
  assert.equal(r1.id, 'apt_1')
  assert.equal(r1.appointment.source, SCHEDULE_SOURCE_APPOINTMENT)
  assert.equal(r1.appointment.time, '18:30')
  state = r1.state

  // 2) 防重复添加完全相同的待履行约定
  const r1Dup = applyAppointmentTool(
    state,
    { action: 'add', day: 4, time: '18:30', title: '一起吃晚饭', location: '开放厨房' },
    nowCtx,
  )
  assert.equal(r1Dup.ok, true)
  assert.equal(r1Dup.duplicated, true)
  assert.equal(r1Dup.id, 'apt_1')
  assert.equal(r1Dup.state.items.filter(i => i.source === SCHEDULE_SOURCE_APPOINTMENT).length, 1)

  // 3) add（相对 dayOffset + 单数字小时补零）
  const r2 = applyAppointmentTool(
    state,
    { action: 'add', dayOffset: 1, time: '9:05', title: '周末去逛画展', location: '市美术馆' },
    nowCtx,
  )
  assert.equal(r2.ok, true)
  assert.equal(r2.id, 'apt_2')
  assert.equal(r2.appointment.day, 5)
  assert.equal(r2.appointment.time, '09:05')
  state = r2.state

  // 4) list 按 day / source / status 精准筛选（只读不改状态）
  const listApts = applyAppointmentTool(state, { action: 'list', source: 'appointment', status: 'pending' }, nowCtx)
  assert.equal(listApts.ok, true)
  assert.equal(listApts.readOnly, true)
  assert.equal(listApts.count, 2)
  assert.deepEqual(listApts.items.map(i => i.id), ['apt_1', 'apt_2'])

  const listDay4Routines = applyAppointmentTool(
    state,
    { action: 'list', day: 4, source: 'routine', status: 'pending' },
    nowCtx,
  )
  assert.equal(listDay4Routines.ok, true)
  assert.equal(listDay4Routines.count, 3)

  // 5) 前瞻注入：不再受 diff <= 30 门槛限制；17:59 时 routine 超时 >90m（14:00 写生）自动淡出，
  //    同时间 18:30 开放厨房做晚饭与 apt_1 重合去重，仅注入接下来最近的 2 项（18:30 apt_1 + 21:00 客厅画架收尾插画稿），不注入远期 apt_2
  const lookahead1759 = buildAppointmentTurnReminder(state, { day: 4, clock: '17:59' })
  assert.ok(lookahead1759.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 稍后，约 31 分钟后'))
  assert.ok(lookahead1759.includes('[日常] 第4天 21:00「客厅画架收尾插画稿」（客厅画架） · 稍后，约 3 小时后'))
  assert.equal(lookahead1759.includes('街角咖啡馆写生'), false, '超时 >90 分钟的 routine 应自动淡出')
  assert.equal(lookahead1759.includes('开放厨房做晚饭'), false, '同时间点已有约定，日常「开放厨房做晚饭」不应重复提醒')
  assert.equal(lookahead1759.includes('周末去逛画展'), false, '最近第 1 条约定 apt_1 已在 top 2 中，不应再追加 apt_2')
  assert.ok(lookahead1759.includes('schedule_read'))

  const settleText = buildAppointmentSettlementSection(state, { day: 4, clock: '17:59' })
  assert.ok(settleText.includes('apt_1'))
  assert.ok(settleText.includes('apt_2'))
  assert.ok(settleText.includes('平时 0 调用'))

  // 6) 临近提醒 + 同时间点 routine(18:30 开放厨房做晚饭) 与 appointment(18:30 一起吃晚饭) 不重复刷屏
  const approaching = buildAppointmentTurnReminder(state, { day: 4, clock: '18:00' })
  assert.ok(approaching.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 即将到点，约 30 分钟后'))
  assert.ok(approaching.includes('[日常] 第4天 21:00「客厅画架收尾插画稿」（客厅画架） · 稍后，约 3 小时后'))
  assert.ok(approaching.includes('这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃'))
  assert.equal(approaching.includes('开放厨房做晚饭'), false, '同时间点已有约定，日常「开放厨房做晚饭」不应重复提醒')
  assert.equal(approaching.includes('周末去逛画展'), false, '远期约定 apt_2 不应被注入')

  // 7) 到点（-60 <= diff <= 0）与约定超时（diff < -60）
  const dueExact = buildAppointmentTurnReminder(state, { day: 4, clock: '18:30' })
  assert.ok(dueExact.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 已到点'))
  const overdue = buildAppointmentTurnReminder(state, { day: 4, clock: '19:31' })
  assert.ok(overdue.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 已超时 61 分钟'))

  // 8) update 推迟约定 apt_1 到 20:00 -> 19:31 再次变为临近提醒（diff = +29）
  const updApt = applyAppointmentTool(state, { action: 'update', id: 'apt_1', time: '20:00' }, { day: 4, clock: '19:31' })
  assert.equal(updApt.ok, true)
  assert.equal(updApt.appointment.time, '20:00')
  state = updApt.state
  const rescheduledReminder = buildAppointmentTurnReminder(state, { day: 4, clock: '19:31' })
  assert.ok(rescheduledReminder.includes('[约定] 第4天 20:00「一起吃晚饭」（开放厨房） · 即将到点，约 29 分钟后'))

  // 9) complete / cancel 与非法输入拦截
  const rComp = applyAppointmentTool(state, { action: 'complete', id: 'apt_1' }, { day: 4, clock: '20:10' })
  assert.equal(rComp.ok, true)
  assert.equal(rComp.status, 'completed')
  state = rComp.state

  const rCancel = applyAppointmentTool(state, { action: 'cancel', title: '逛画展' }, { day: 4, clock: '20:20' })
  assert.equal(rCancel.ok, true)
  assert.equal(rCancel.id, 'apt_2')
  assert.equal(rCancel.status, 'cancelled')
  state = rCancel.state

  assert.equal(applyAppointmentTool(state, { action: 'add', time: '25:00', title: '非法时间' }, nowCtx).ok, false)
  assert.equal(applyAppointmentTool(state, { action: 'complete', id: 'apt_999' }, nowCtx).ok, false)
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '17:00').label, '待办')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '18:10').label, '即将到点')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '18:45').label, '已到点')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '19:45').label, '已超时')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30', status: 'completed' }, 4, '19:45').label, '已完成')
  assert.equal(normalizeClockTime('8:05'), '08:05')
  assert.equal(toTotalMinutes(2, '00:00') - toTotalMinutes(1, '23:30'), 30)
})

test('第 3 号开场白（周五 11:35）跨天连续流初始化：预铺第 5 天 + 第 6 天节点、0 条预置约定、前瞻注入 14:00 写生与 18:30 做晚饭', () => {
  const state = createInitialAppointmentsState(OPENING_PRESET_FRIDAY_SCHEDULE)
  const nowCtx = { day: 5, weekday: '周五', clock: '11:35' }

  // 1) 预铺窗口包含第 5 天（周五 3 节点）与第 6 天（周六 3 节点），共 6 项待办剧情节点
  assert.deepEqual(state.seededDays, [5, 6])
  const day5Routines = state.items.filter(i => i.day === 5 && i.source === SCHEDULE_SOURCE_ROUTINE && i.status === 'pending')
  const day6Routines = state.items.filter(i => i.day === 6 && i.source === SCHEDULE_SOURCE_ROUTINE && i.status === 'pending')
  assert.equal(day5Routines.length, 3)
  assert.equal(day6Routines.length, 3)

  // 2) 开局不预置任何假约定（0 条 appointment，nextSeq 保持 1），完全由正文互动后后台动态写入
  const presetAppointments = state.items.filter(i => i.source === SCHEDULE_SOURCE_APPOINTMENT)
  assert.equal(presetAppointments.length, 0)
  assert.equal(state.nextSeq, 1)

  // 3) 前台 11:35 前瞻注入：取最近 2 项剧情节点（14:00 街角咖啡馆写生 + 18:30 开放厨房做晚饭），无预置约定
  const reminder = buildAppointmentTurnReminder(state, nowCtx)
  assert.ok(reminder.includes('[日常] 第5天 14:00「街角咖啡馆写生」（街角咖啡馆） · 稍后，约 2.4 小时后'))
  assert.ok(reminder.includes('[日常] 第5天 18:30「开放厨房做晚饭」（开放厨房） · 稍后，约 6.9 小时后'))
  assert.equal(reminder.includes('[约定]'), false, '开局无预置约定，不应注入任何约定条目')

  // 4) 前台只读 schedule_read 查阅今天与明天（周六）安排
  const readToday = queryScheduleRead(state, { scope: 'today' }, nowCtx)
  assert.equal(readToday.ok, true)
  assert.equal(readToday.items.filter(i => i.source === SCHEDULE_SOURCE_APPOINTMENT).length, 0)
  assert.ok(readToday.summary.includes('街角咖啡馆写生'))
  assert.ok(readToday.summary.includes('开放厨房做晚饭'))
  assert.ok(readToday.summary.includes('客厅画架收尾插画稿'))

  const readTomorrow = queryScheduleRead(state, { day: 6 }, nowCtx)
  assert.equal(readTomorrow.ok, true)
  assert.ok(readTomorrow.summary.includes('街区商店采买早午餐食材'), '查询第 6 天（周六）应自动展示周末剧情节点')
})

test('统一日程模块宿主集成：后台 CRUD + 前台只读 schedule_read + 严格 (turn, textVersion) 回退/重生成/切版本同步', async () => {
  const gameId = 'game_appt_timeline'
  const foregroundTools = new Map()
  const settlementTools = new Map()
  const settlementSections = new Map()
  const turnSections = new Map()
  const handlers = new Map()
  const settledListeners = []
  const timelineListeners = []
  const publishedEvents = []

  const outputStore = new Map()
  const activeKeys = new Map([
    [1, 'v1'],
    [2, 'v2a'],
  ])
  const turnStats = new Map([
    [1, { 时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:00' } }],
    [2, { 时空: { 累计天数: 1, 星期: '周一', 当前时间: '18:10' } }],
  ])
  let headTurn = 2

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(def) {
      foregroundTools.set(def.name, def)
    },
    settlementTool(def) {
      settlementTools.set(def.name, def)
    },
    settlementSection(def) {
      settlementSections.set(def.name, def)
    },
    turnSection(def) {
      turnSections.set(def.name, def)
    },
    handle(name, fn) {
      handlers.set(name, fn)
    },
    onTurnSettled(fn) {
      settledListeners.push(fn)
    },
    onTimelineChanged(fn) {
      timelineListeners.push(fn)
    },
    async getTurnState() {
      return {
        turn: headTurn,
        textVersion: activeKeys.get(headTurn) || null,
        generating: false,
        settling: false,
        settled: true,
      }
    },
    async getTurn({ turn }) {
      const stat = turnStats.get(turn)
      if (!stat) return null
      return { turn, textVersion: activeKeys.get(turn) || null, variables: { stat_data: stat } }
    },
    async publishOutput({ turn, name, value }) {
      const key = activeKeys.get(turn)
      if (!key) throw new Error('missing key')
      outputStore.set(`${APPOINTMENTS_PLUGIN_NAME}:${name}:${turn}:${key}`, structuredClone(value))
      return { turn, textVersion: key }
    },
    async readOutput({ turn, plugin, name }) {
      const maxTurn = Number.isInteger(turn) ? turn : headTurn
      for (let t = maxTurn; t >= 1; t -= 1) {
        const key = activeKeys.get(t)
        if (!key) continue
        const hit = outputStore.get(`${plugin}:${name}:${t}:${key}`)
        if (hit) {
          return { plugin, name, turn: t, textVersion: key, value: structuredClone(hit) }
        }
      }
      return null
    },
    async publishState(evt) {
      publishedEvents.push(structuredClone(evt))
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })

  // 1) 严格权限隔离：schedule_appointment 仅在后台 settlementTools，schedule_read 在前台 foregroundTools
  assert.equal(foregroundTools.has('schedule_appointment'), false, '写工具绝不能暴露给前台')
  assert.equal(foregroundTools.has('schedule_read'), true, '应向前台注册轻量只读工具 schedule_read')
  assert.equal(settlementTools.has('schedule_appointment'), true, '应向后台注册完整 CRUD 工具 schedule_appointment')
  assert.equal(settlementSections.has('linwei-appointments-settlement'), true)
  assert.equal(turnSections.has('linwei-appointments-reminder'), true)
  assert.equal(handlers.has(`${APPOINTMENTS_PLUGIN_NAME}/appointments:state`), true)

  // 校验所有前台工具（phone_wechat / phone_moment / schedule_read）均声明 modes: ['play', 'story'] 与 output/instruction，确保进入前台 request.tools
  for (const fgName of ['phone_wechat', 'phone_moment', 'schedule_read']) {
    const def = foregroundTools.get(fgName)
    assert.ok(def, `前台工具 ${fgName} 应已注册`)
    assert.ok(Array.isArray(def.modes) && def.modes.includes('play') && def.modes.includes('story'), `${fgName} 必须声明 modes: ['play', 'story'] 才能进入前台 request.tools`)
    assert.equal(def.output?.schema?.type, 'string', `${fgName} 应声明 string output schema`)
    assert.equal(typeof def.output?.render, 'function', `${fgName} 应声明 output.render`)
    assert.ok(typeof def.instruction === 'string' && def.instruction.length > 0, `${fgName} 应声明 instruction`)
  }

  const apptTool = settlementTools.get('schedule_appointment')
  const readTool = foregroundTools.get('schedule_read')
  const apptSettleSec = settlementSections.get('linwei-appointments-settlement')
  const apptTurnSec = turnSections.get('linwei-appointments-reminder')
  const getApptState = handlers.get(`${APPOINTMENTS_PLUGIN_NAME}/appointments:state`)

  // 2) Turn 2 (v2a) 后台结算新增 apt_1（第 1 天 18:30 吃晚饭）
  const addRes1 = await apptTool.execute({
    gameId,
    turn: 2,
    arguments: { action: 'add', day: 1, time: '18:30', title: '一起在厨房吃晚饭', location: '开放厨房' },
  })
  assert.equal(addRes1.ok, true)
  assert.equal(addRes1.id, 'apt_1')
  assert.ok(
    publishedEvents.some(e => e.name === APPOINTMENTS_STATE_CHANNEL && e.data?.pendingCount >= 1),
    '工具写入后应通过 publishState 推送 appointments 频道',
  )

  const stateAtT2 = await getApptState({ gameId })
  const apt1InT2 = stateAtT2.appointments.find(a => a.id === 'apt_1')
  assert.ok(apt1InT2)
  assert.equal(apt1InT2.timing.label, '即将到点')
  assert.ok(stateAtT2.appointments.some(a => a.source === SCHEDULE_SOURCE_ROUTINE), '状态栏应统一展示日常与约定')

  // 前台只读工具 schedule_read 可查到今日日常与 apt_1（使用真实 registerTool (args, execCtx) 签名并返回 JSON 字符串）
  const fgReadT2Raw = await readTool.execute(
    { scope: 'today' },
    { agent: { session: { id: gameId }, phase: { turn: 2 } } },
  )
  assert.equal(typeof fgReadT2Raw, 'string', 'registerTool 返回值应为 JSON 字符串')
  const fgReadT2 = JSON.parse(fgReadT2Raw)
  assert.equal(fgReadT2.ok, true)
  assert.ok(fgReadT2.items.some(i => i.id === 'apt_1'))
  assert.ok(fgReadT2.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE))

  // 3) Turn 3 (v3a) 生成前：turnSection 对比 Turn 2 时间（18:10）与 18:30 -> 前瞻注入最近 2 项
  headTurn = 3
  activeKeys.set(3, 'v3a')
  turnStats.set(3, { 时空: { 累计天数: 1, 星期: '周一', 当前时间: '18:35' } })
  const fgReminderT3 = await apptTurnSec.text({ gameId, turn: 3, storyTurn: 3 })
  assert.ok(fgReminderT3.includes('[约定] 第1天 18:30「一起在厨房吃晚饭」（开放厨房） · 即将到点，约 20 分钟后'))
  assert.ok(fgReminderT3.includes('这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃'))
  assert.ok(fgReminderT3.includes('schedule_read'))

  // Turn 3 (v3a) 后台结算新增 apt_2（第 2 天 10:00 看画展）
  const addRes2 = await apptTool.execute({
    gameId,
    turn: 3,
    arguments: { action: 'add', day: 2, time: '10:00', title: '看插画展', location: '街区美术馆' },
  })
  assert.equal(addRes2.ok, true)
  assert.equal(addRes2.id, 'apt_2')
  assert.deepEqual(
    (await getApptState({ gameId })).appointments.filter(a => a.source === SCHEDULE_SOURCE_APPOINTMENT).map(a => a.id),
    ['apt_1', 'apt_2'],
  )

  // 4) 重生成 Turn 3 -> 新版本 v3b：绝不泄露 v3a 的 apt_2
  activeKeys.set(3, 'v3b')
  for (const fn of timelineListeners) {
    await fn({ gameId, kind: 'regenerate', turn: 3, textVersion: 'v3b' })
  }
  const fgReminderRegen = await apptTurnSec.text({ gameId, turn: 4, storyTurn: 3 })
  assert.ok(fgReminderRegen.includes('一起在厨房吃晚饭'))
  assert.equal(fgReminderRegen.includes('看插画展'), false)

  const fgReadRegenRaw = await readTool.execute(
    { scope: 'upcoming' },
    { agent: { session: { id: gameId }, phase: { turn: 4 } }, storyTurn: 3 },
  )
  const fgReadRegen = JSON.parse(fgReadRegenRaw)
  assert.equal(fgReadRegen.items.some(i => i.id === 'apt_2'), false, '重生成时前台只读工具绝不泄露旧版本 apt_2')

  const settleSecV3b = await apptSettleSec.text({ gameId, turn: 3 })
  assert.ok(settleSecV3b.includes('apt_1'))
  assert.equal(settleSecV3b.includes('apt_2'), false, 'v3b 后台结算绝不能看到 v3a 的 apt_2')

  // v3b 后台结算完成 apt_1 -> 移入 completedAppointments
  const compV3b = await apptTool.execute({
    gameId,
    turn: 3,
    arguments: { action: 'complete', id: 'apt_1' },
  })
  assert.equal(compV3b.ok, true)
  const stateV3b = await getApptState({ gameId })
  assert.equal(stateV3b.appointments.filter(a => a.source === SCHEDULE_SOURCE_APPOINTMENT).length, 0)
  assert.ok(stateV3b.completedAppointments.some(a => a.id === 'apt_1'))

  // 5) 切换版本回 v3a：精准还原 [apt_1, apt_2]
  activeKeys.set(3, 'v3a')
  const stateSwitchedBack = await getApptState({ gameId })
  assert.deepEqual(
    stateSwitchedBack.appointments.filter(a => a.source === SCHEDULE_SOURCE_APPOINTMENT).map(a => a.id),
    ['apt_1', 'apt_2'],
  )

  // 6) 回退到 Turn 1：约定清空为 0 条；回到 Turn 2：精准还原 [apt_1]
  headTurn = 1
  activeKeys.delete(3)
  const beforeRollbackPub = publishedEvents.length
  for (const fn of timelineListeners) {
    await fn({ gameId, kind: 'rollback', turn: 1 })
  }
  await new Promise(r => setTimeout(r, 10))
  assert.ok(publishedEvents.length > beforeRollbackPub, '回退应触发 publishState 同步前端')
  assert.equal(
    (await getApptState({ gameId })).appointments.filter(a => a.source === SCHEDULE_SOURCE_APPOINTMENT).length,
    0,
  )

  headTurn = 2
  assert.deepEqual(
    (await getApptState({ gameId })).appointments.filter(a => a.source === SCHEDULE_SOURCE_APPOINTMENT).map(a => a.id),
    ['apt_1'],
  )
})

test('前台 turnSection 前瞻注入专项：远期 3 小时前瞻 2 项、3 条未完成约定仅补最近 1 条且去重、防跳戏小说节奏指引、routine 超时淡出、无待办 0 注入', () => {
  // 1) 无待办时 0 注入
  assert.equal(buildAppointmentTurnReminder(createInitialAppointmentsState(), { day: 5, clock: '10:00' }), '')

  // 2) 远期事项（距今 3 小时）也会取接下来 2 项前瞻注入；同时存在 3 条未完成约定时，仅额外补最近第 1 条（共 3 条）
  let state = ensureRoutineWindow(createInitialAppointmentsState(), 5).state
  // 当前 11:00，最近 2 项日常是 14:00 街角咖啡馆写生（3 小时后）与 18:30 开放厨房做晚饭（7.5 小时后）
  // 新增 3 条未完成双方约定，均排在前 2 项日常之后（20:30 距 18:30 做晚饭 120 分钟 > 90m 不压制 18:30 日常）
  state = applyAppointmentTool(
    state,
    { action: 'add', day: 5, time: '20:30', title: '江边夜跑', location: '江边步道' },
    { day: 5, clock: '11:00' },
  ).state
  state = applyAppointmentTool(
    state,
    { action: 'add', day: 6, time: '10:00', title: '美术馆看展', location: '市美术馆' },
    { day: 5, clock: '11:00' },
  ).state
  state = applyAppointmentTool(
    state,
    { action: 'add', day: 6, time: '20:00', title: '看露天电影', location: '广场' },
    { day: 5, clock: '11:00' },
  ).state

  const reminder3Items = buildAppointmentTurnReminder(state, { day: 5, clock: '11:00' })
  const bulletLines3 = reminder3Items.split('\n').filter(line => line.startsWith('- '))
  assert.equal(bulletLines3.length, 3, '前 2 项日常 + 额外补最近第 1 条未完成约定，共 3 条')
  assert.ok(bulletLines3[0].includes('[日常] 第5天 14:00「街角咖啡馆写生」（街角咖啡馆） · 稍后，约 3 小时后'))
  assert.ok(bulletLines3[1].includes('[日常] 第5天 18:30「开放厨房做晚饭」（开放厨房） · 稍后，约 7.5 小时后'))
  assert.ok(bulletLines3[2].includes('[约定] 第5天 20:30「江边夜跑」（江边步道） · 稍后，约 9.5 小时后'))
  assert.equal(reminder3Items.includes('美术馆看展'), false, '第 2 条未完成约定不应注入')
  assert.equal(reminder3Items.includes('看露天电影'), false, '第 3 条未完成约定不应注入')
  assert.ok(reminder3Items.includes('这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃'))
  assert.ok(
    reminder3Items.includes(
      '正在展开的当下互动与场景不要强行跳过，一旦当下这一幕自然收束，允许按小说节奏自由跨时段甚至跨夜跃迁到流里的下一个剧情节点',
    ),
    '应包含小说节奏防跳戏指引（不跳过当下场景、收束后允许自由跨时段跨夜跃迁）',
  )
  assert.equal(reminder3Items.includes('严禁为了赶去赴约而在本轮擅自跨时段快进'), false, '应移除旧的机械限速文案')
  assert.ok(reminder3Items.includes('如需查看更多日程可调用 `schedule_read`'))

  // 3) 当最近第 1 条约定已在前 2 项中时去重（不重复也不顺延补第 2 条约定），仅输出 2 条
  //    此时 17:00：14:00 写生已超时 180 分钟（>90m）自动淡出，前 2 项变为 18:30 开放厨房做晚饭 + 20:30 江边夜跑
  const reminder2Items = buildAppointmentTurnReminder(state, { day: 5, clock: '17:00' })
  const bulletLines2 = reminder2Items.split('\n').filter(line => line.startsWith('- '))
  assert.equal(bulletLines2.length, 2, '最近约定已在前 2 项中，应去重且不再补第 2 条约定')
  assert.equal(reminder2Items.includes('街角咖啡馆写生'), false, '超时 >90 分钟的 routine 应自动淡出，不占前瞻名额')
  assert.ok(bulletLines2[0].includes('[日常] 第5天 18:30「开放厨房做晚饭」（开放厨房） · 稍后，约 1.5 小时后'))
  assert.ok(bulletLines2[1].includes('[约定] 第5天 20:30「江边夜跑」（江边步道） · 稍后，约 3.5 小时后'))
  assert.equal(reminder2Items.includes('美术馆看展'), false)

  // 4) routine 全部超时 >90 分钟淡出且无其他待办时，返回空字符串（0 注入）；
  //    同日超时 4 小时内的 appointment 仍保留提醒爽约，超过 4 小时或跨天则自动归档为已错过（0 注入）
  const onlyDay5RoutineState = ensureDailyRoutines(createInitialAppointmentsState(), 5).state
  assert.equal(
    buildAppointmentTurnReminder(onlyDay5RoutineState, { day: 6, clock: '02:00' }),
    '',
    '所有日常均超时 >90 分钟淡出且无其他待办时应 0 注入',
  )

  const overdueAptState = applyAppointmentTool(
    onlyDay5RoutineState,
    { action: 'add', day: 5, time: '20:00', title: '一起去夜市' },
    { day: 5, clock: '18:00' },
  ).state
  const sameDayOverdueReminder = buildAppointmentTurnReminder(overdueAptState, { day: 5, clock: '23:50' })
  assert.ok(sameDayOverdueReminder.includes('[约定] 第5天 20:00「一起去夜市」 · 已超时 230 分钟'))
  assert.ok(sameDayOverdueReminder.includes('[日常] 第6天 10:00「街区商店采买早午餐食材」（街区商店）'), '同日超时约定之后应自然顺接明天第一个剧情节点')
  assert.equal(sameDayOverdueReminder.includes('开放厨房做晚饭'), false, '已超时 >90 分钟的 18:30 做晚饭日常应已淡出')
  const crossDayReminder = buildAppointmentTurnReminder(overdueAptState, { day: 6, clock: '02:00' })
  assert.equal(crossDayReminder.includes('一起去夜市'), false, '跨天且超时 >4 小时的约定应自动归档为已错过，不再注入前台')
  assert.ok(crossDayReminder.includes('街区商店采买早午餐食材'), '跨天后应自然顺接第 6 天节点')
})

test('回归：超时 >90 分钟的日常（18:30 开放厨房做晚饭 @ 21:10）自动移出状态栏待办、后台结算清单与前台前瞻，而同时间超时约定仍保留「已超时」且顺接明天节点', async () => {
  // 1) 纯函数边界校验：diff === -90（20:00）尚未淡出，diff === -91（20:01）及 21:10（diff === -160）自动淡出
  let state = ensureRoutineWindow(createInitialAppointmentsState(), 5).state
  const dinnerRoutine = state.items.find(i => i.id === 'rt_d5_dinner')
  assert.ok(dinnerRoutine && dinnerRoutine.time === '18:30' && dinnerRoutine.title === '开放厨房做晚饭')

  assert.equal(evaluateAppointmentTiming(dinnerRoutine, 5, '20:00').faded, false)
  assert.equal(isActivePendingAppointment(dinnerRoutine, 5, '20:00'), true)
  assert.equal(evaluateAppointmentTiming(dinnerRoutine, 5, '20:01').faded, true)
  assert.equal(isActivePendingAppointment(dinnerRoutine, 5, '20:01'), false)
  assert.equal(evaluateAppointmentTiming(dinnerRoutine, 5, '21:10').faded, true)
  assert.equal(isActivePendingAppointment(dinnerRoutine, 5, '21:10'), false)

  // 同时间 18:30 的双方约定在 21:10 仍保留「已超时」，绝不淡出
  const addApt = applyAppointmentTool(
    state,
    { action: 'add', day: 5, time: '18:30', title: '一起吃晚饭', location: '开放厨房' },
    { day: 5, clock: '17:00' },
  )
  assert.equal(addApt.ok, true)
  state = addApt.state
  const dinnerApt = state.items.find(i => i.id === 'apt_1')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '21:10').status, 'overdue')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '21:10').label, '已超时')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '21:10').faded, false)
  assert.equal(isActivePendingAppointment(dinnerApt, 5, '21:10'), true)

  // 2) 后台结算清单（settlementSection）与前台前瞻（turnSection）均在 21:10 自动过滤做晚饭等过时日常，保留超时约定、今晚 21:00 节点与明天节点
  const settle2110 = buildAppointmentSettlementSection(state, { day: 5, clock: '21:10' })
  assert.equal(settle2110.includes('rt_d5_dinner'), false, '后台结算清单应过滤已超时 >90 分钟的 18:30 做晚饭日常')
  assert.equal(settle2110.includes('rt_d5_cafe'), false, '后台结算清单应过滤已超时 >90 分钟的 14:00 写生日常')
  assert.ok(settle2110.includes('rt_d5_night_draw'), '未过时的 21:00 客厅画架收尾插画稿应保留在后台结算清单')
  assert.ok(settle2110.includes('rt_d6_market'), '跨天连续流应包含明天（第 6 天）的节点')
  assert.ok(settle2110.includes('apt_1') && settle2110.includes('已超时'), '同时间超时的双方约定应保留在后台结算清单并标「已超时」')

  const turn2110 = buildAppointmentTurnReminder(state, { day: 5, clock: '21:10' })
  assert.equal(turn2110.includes('开放厨房做晚饭'), false, '前台前瞻注入应过滤已超时 >90 分钟的做晚饭日常')
  assert.ok(turn2110.includes('[约定] 第5天 18:30「一起吃晚饭」（开放厨房） · 已超时 160 分钟'))
  assert.ok(turn2110.includes('[日常] 第5天 21:00「客厅画架收尾插画稿」（客厅画架） · 已到点'))

  // 3) 原记录保留在 state.items 中，重复铺设不会重新生成已过时日常
  const reSeeded = ensureDailyRoutines(state, 5)
  assert.equal(reSeeded.added.length, 0)
  assert.ok(reSeeded.state.items.some(i => i.id === 'rt_d5_dinner'))

  // 4) 宿主 RPC appointments:state 与 publishState 待办计数均自动过滤已淡出日常，保留超时约定 + 今晚剩余 + 明天节点
  const gameId = 'game_faded_routine_2110'
  const handlers = new Map()
  const settlementTools = new Map()
  const settledListeners = []
  const publishedEvents = []
  const outputStore = new Map()

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool() {},
    settlementTool(def) {
      settlementTools.set(def.name, def)
    },
    settlementSection() {},
    turnSection() {},
    handle(name, fn) {
      handlers.set(name, fn)
    },
    onTurnSettled(fn) {
      settledListeners.push(fn)
    },
    onTimelineChanged() {},
    async getTurnState() {
      return { turn: 1, textVersion: 'v1', generating: false, settling: false, settled: true }
    },
    async getTurn() {
      return {
        turn: 1,
        textVersion: 'v1',
        variables: { stat_data: { 时空: { 累计天数: 5, 星期: '周五', 当前时间: '21:10' } } },
      }
    },
    async publishOutput({ turn, name, value }) {
      outputStore.set(`${APPOINTMENTS_PLUGIN_NAME}:${name}:${turn}:v1`, structuredClone(value))
      return { turn, textVersion: 'v1' }
    },
    async readOutput({ turn, plugin, name }) {
      const hit = outputStore.get(`${plugin}:${name}:${turn}:v1`)
      return hit ? { plugin, name, turn, textVersion: 'v1', value: structuredClone(hit) } : null
    },
    async publishState(evt) {
      publishedEvents.push(structuredClone(evt))
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })
  const apptTool = settlementTools.get('schedule_appointment')
  const getApptState = handlers.get(`${APPOINTMENTS_PLUGIN_NAME}/appointments:state`)

  // 在第 5 天 21:10 新增一条同为 18:30 的双方约定（已超时 160 分钟）
  const added = await apptTool.execute({
    gameId,
    turn: 1,
    arguments: { action: 'add', day: 5, time: '18:30', title: '一起吃晚饭', location: '开放厨房' },
  })
  assert.equal(added.ok, true)

  const rpcState = await getApptState({ gameId })
  const pendingIds = rpcState.appointments.map(a => a.id)
  assert.deepEqual(
    pendingIds,
    ['apt_1', 'rt_d5_night_draw', 'rt_d6_market', 'rt_d6_sketch', 'rt_d6_dinner'],
    '21:10 状态栏待办列表应自动移除 14:00/18:30 过时日常，按跨天连续流返回超时约定 + 今晚 21:00 节点 + 明天 3 节点',
  )
  assert.equal(rpcState.appointments.some(a => a.id === 'rt_d5_dinner'), false)
  const aptInRpc = rpcState.appointments.find(a => a.id === 'apt_1')
  assert.equal(aptInRpc.timing.status, 'overdue')
  assert.equal(aptInRpc.timing.label, '已超时')

  // publishState 推送的 pendingCount 也应与状态栏待办数严格一致（5 项）
  const lastPub = [...publishedEvents].reverse().find(e => e.name === APPOINTMENTS_STATE_CHANNEL)
  assert.ok(lastPub)
  assert.equal(lastPub.data.pendingCount, 5)

  // turn-settled 推送同样应过滤已淡出日常
  for (const fn of settledListeners) {
    await fn({ gameId, turn: 1, textVersion: 'v1' })
  }
  await new Promise(r => setTimeout(r, 10))
  const settledPub = [...publishedEvents].reverse().find(e => e.name === APPOINTMENTS_STATE_CHANNEL && e.data?.reason === 'turn-settled')
  assert.ok(settledPub)
  assert.equal(settledPub.data.pendingCount, 5)

  // 5) 双方约定超时自动归档边界：
  //    a) 同日正好超时 4 小时（diff === -240，18:30 @ 22:30）仍保留「已超时」；
  //    b) 同日超时超过 4 小时（diff === -241，18:30 @ 22:31）自动视为「已错过」移出待办、后台清单与前台前瞻；
  //    c) 已跨天（第 5 天 22:00 @ 第 6 天 00:10，即使仅超时 130 分钟 <= 4 小时）同样自动视为「已错过」移出待办。
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '22:30').status, 'overdue')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '22:30').faded, false)
  assert.equal(isActivePendingAppointment(dinnerApt, 5, '22:30'), true)

  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '22:31').status, 'missed')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '22:31').label, '已错过')
  assert.equal(evaluateAppointmentTiming(dinnerApt, 5, '22:31').faded, true)
  assert.equal(isActivePendingAppointment(dinnerApt, 5, '22:31'), false)

  const settle2231 = buildAppointmentSettlementSection(state, { day: 5, clock: '22:31' })
  assert.equal(settle2231.includes('apt_1'), false, '超时 >4 小时的约定应从后台结算清单移出')
  const turn2231 = buildAppointmentTurnReminder(state, { day: 5, clock: '22:31' })
  assert.equal(turn2231.includes('一起吃晚饭'), false, '超时 >4 小时的约定应从前台前瞻注入移出')

  const lateNightState = applyAppointmentTool(
    state,
    { action: 'add', day: 5, time: '22:00', title: '天台看星星', location: '公寓天台' },
    { day: 5, clock: '20:00' },
  ).state
  const lateApt = lateNightState.items.find(i => i.title === '天台看星星')
  assert.ok(lateApt)
  assert.equal(evaluateAppointmentTiming(lateApt, 6, '00:10').status, 'missed')
  assert.equal(evaluateAppointmentTiming(lateApt, 6, '00:10').label, '已错过')
  assert.equal(evaluateAppointmentTiming(lateApt, 6, '00:10').faded, true)
  assert.equal(isActivePendingAppointment(lateApt, 6, '00:10'), false)
  assert.equal(
    buildAppointmentSettlementSection(lateNightState, { day: 6, clock: '00:10' }).includes('天台看星星'),
    false,
    '跨天约定应从后台结算清单自动移出',
  )
  assert.equal(
    buildAppointmentTurnReminder(lateNightState, { day: 6, clock: '00:10' }).includes('天台看星星'),
    false,
    '跨天约定应从前台前瞻注入自动移出',
  )
})

test('回归：跨天连续流自然顺接明天节点、移除 23:00 深夜硬编码提示与旧存档废弃 routine 向后兼容', () => {
  // 1) 不再导出 23:00 深夜硬编码常量
  assert.equal('LATE_NIGHT_REMINDER_MINUTES' in appointmentsModule, false, '应彻底移除 23:00 深夜硬编码阈值')
  assert.equal('LATE_NIGHT_TRANSITION_HINT' in appointmentsModule, false, '应彻底移除 23:00 深夜硬编码提示文案')

  // 2) 空状态即使在 23:15 也返回空字符串（不再输出深夜硬提示）
  assert.equal(
    buildAppointmentTurnReminder(createInitialAppointmentsState(), { day: 5, clock: '23:15' }),
    '',
    '无待办时即使 23:15 也不应注入 23:00 硬编码提示',
  )

  // 3) 跨天连续流（周五 + 周六）：今晚所有节点完成或淡出后，前瞻自然跨夜顺接到明天的下一个节点
  let streamState = ensureRoutineWindow(createInitialAppointmentsState(), 5).state
  assert.deepEqual(streamState.seededDays, [5, 6])
  for (const item of streamState.items.filter(i => i.day === 5)) {
    streamState = applyAppointmentTool(
      streamState,
      { action: 'complete', id: item.id },
      { day: 5, clock: '21:40' },
    ).state
  }

  const nextMorningFlow = buildAppointmentTurnReminder(streamState, { day: 5, clock: '22:10' })
  const bulletLines = nextMorningFlow.split('\n').filter(line => line.startsWith('- '))
  assert.equal(bulletLines.length, 2, '今晚节点走完后，应自然顺接明天的接下来 2 项剧情节点')
  assert.ok(bulletLines[0].includes('[日常] 第6天 10:00「街区商店采买早午餐食材」（街区商店）'))
  assert.ok(bulletLines[1].includes('[日常] 第6天 14:30「街角咖啡馆午后采风写生」（街角咖啡馆）'))
  assert.equal(nextMorningFlow.includes('已入深夜'), false, '不应再出现 23:00 深夜硬编码提示')

  // 即使在 23:30，也依然是自然顺接明天节点，绝无深夜特例补丁
  const at2330 = buildAppointmentTurnReminder(streamState, { day: 5, clock: '23:30' })
  assert.ok(at2330.includes('[日常] 第6天 10:00「街区商店采买早午餐食材」（街区商店）'))
  assert.equal(at2330.includes('已入深夜'), false)

  // 4) 旧存档残留的已废弃 routine（睡觉、洗澡、画稿、午饭、睡懒觉/早餐、逛展/画画）全部清洗过滤，绝不误伤自定义 appointment
  const legacyDeprecatedRoutines = [
    { id: 'rt_d5_sleep', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '5:sleep', day: 5, time: '23:30', title: '睡觉', location: '林微卧室', status: 'pending' },
    { id: 'rt_d5_bath', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '5:bath', day: 5, time: '22:00', title: '洗澡', location: '浴室', status: 'pending' },
    { id: 'rt_d5_draw', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '5:draw', day: 5, time: '09:00', title: '画稿', location: '客厅画架', status: 'pending' },
    { id: 'rt_d5_lunch', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '5:lunch', day: 5, time: '12:00', title: '午饭', location: '开放厨房', status: 'pending' },
    { id: 'rt_d6_morning', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '6:morning', day: 6, time: '09:30', title: '睡懒觉/早餐', location: '开放厨房', status: 'pending' },
    { id: 'rt_d6_art', source: SCHEDULE_SOURCE_ROUTINE, routineKey: '6:art', day: 6, time: '14:00', title: '逛展/画画', location: '客厅画架', status: 'pending' },
  ]
  const customAppointments = [
    { id: 'apt_1', source: SCHEDULE_SOURCE_APPOINTMENT, routineKey: '', day: 5, time: '23:40', title: '睡觉', location: '林微卧室', status: 'pending' },
    { id: 'apt_2', source: SCHEDULE_SOURCE_APPOINTMENT, routineKey: '', day: 6, time: '12:00', title: '午饭', location: '街角小馆', status: 'pending' },
  ]

  for (const legacyItem of legacyDeprecatedRoutines) {
    assert.equal(isDeprecatedRoutine(legacyItem), true, `${legacyItem.id} 应被识别为已废弃 routine`)
    assert.equal(isDeprecatedSleepRoutine(legacyItem), true)
    assert.equal(isActivePendingAppointment(legacyItem, legacyItem.day, '08:00'), false)
  }
  for (const customApt of customAppointments) {
    assert.equal(isDeprecatedRoutine(customApt), false, `自定义 appointment ${customApt.id} 绝不可被误判`)
    assert.equal(isActivePendingAppointment(customApt, 5, '22:30'), true)
  }

  const legacyMixedState = {
    version: 2,
    nextSeq: 3,
    seededDays: [5],
    items: [...legacyDeprecatedRoutines, ...customAppointments],
  }
  const sanitized = sanitizeAppointmentsState(legacyMixedState)
  assert.deepEqual(sanitized.items.map(i => i.id), ['apt_1', 'apt_2'], '清洗后应移除全部已废弃 routine 并完整保留自定义 appointment')
  assert.ok(sanitized.seededDays.includes(5) && sanitized.seededDays.includes(6), '移除旧 routine 后仍保留对应 seededDays 标记')

  const mixedTurn2310 = buildAppointmentTurnReminder(legacyMixedState, { day: 5, clock: '23:10' })
  assert.ok(mixedTurn2310.includes('[约定] 第5天 23:40「睡觉」（林微卧室）'))
  assert.ok(mixedTurn2310.includes('[约定] 第6天 12:00「午饭」（街角小馆）'))
  assert.equal(mixedTurn2310.includes('洗澡'), false)
  assert.equal(mixedTurn2310.includes('已入深夜'), false)
})

test('三层日程流：create(kind="plan")、90分钟三层优先级冲突让位与取消回补、主动推翻不复活、plan软超时淡出不标红与36h低频水位触发', async () => {
  const nowCtx = { day: 5, clock: '11:00' }
  let state = ensureRoutineWindow(createInitialAppointmentsState(), 5).state
  // 第 5 天（周五）routine：14:00 街角咖啡馆写生、18:30 开放厨房做晚饭、21:00 客厅画架收尾插画稿

  // 1) 初始仅有 routine 底稿 -> 未来 36h 水位偏低（activePlan=0, total=0 < 2），后台提示附带预填充邀请
  const wlEmpty = computeScheduleWaterLevel(state, nowCtx)
  assert.equal(wlEmpty.activePlanCount, 0)
  assert.equal(wlEmpty.activeAppointmentCount, 0)
  assert.equal(wlEmpty.needsPrefill, true)
  const settleEmpty = buildAppointmentSettlementSection(state, nowCtx)
  assert.ok(settleEmpty.includes('低频动态计划预填充邀请'), '水位不足时后台提示应包含预填充邀请')
  assert.ok(settleEmpty.includes('kind: "plan"'), '预填充邀请应明确指导使用 kind: "plan"')
  assert.ok(settleEmpty.includes('绝不提前写死剧情结果或替玩家做决定'), '预填充邀请应包含硬边界约束')

  // 2) schedule_appointment 支持 create(kind: "plan") 创建动态计划，默认 kind 为 appointment
  const planRes = applyAppointmentTool(
    state,
    { action: 'create', kind: 'plan', day: 5, time: '15:00', title: '去旧书店挑水彩画册', location: '街角旧书店' },
    nowCtx,
  )
  assert.equal(planRes.ok, true)
  assert.equal(planRes.kind, SCHEDULE_SOURCE_PLAN)
  assert.equal(planRes.item.kind, SCHEDULE_SOURCE_PLAN)
  assert.equal(planRes.item.source, SCHEDULE_SOURCE_PLAN)
  assert.ok(planRes.id.startsWith('pln_'))
  state = planRes.state

  // 非法 kind 应被拦截
  assert.equal(
    applyAppointmentTool(state, { action: 'create', kind: 'routine', day: 5, time: '16:00', title: '非法' }, nowCtx).ok,
    false,
  )

  // 有了 1 条未来 36h 活跃 plan -> 水位充足，后台提示不再附带预填充邀请
  const wlWithPlan = computeScheduleWaterLevel(state, nowCtx)
  assert.equal(wlWithPlan.activePlanCount, 1)
  assert.equal(wlWithPlan.needsPrefill, false)
  const settleWithPlan = buildAppointmentSettlementSection(state, nowCtx)
  assert.equal(settleWithPlan.includes('低频动态计划预填充邀请'), false, '已有活跃 plan 时不应附带预填充邀请')

  // 3) 中优先级 plan（15:00）压制同日 <= 90 分钟内的 routine（14:00 写生，差 60m <= 90m），不压制 18:30 做晚饭（差 210m > 90m）
  const streamAfterPlan = resolveActiveScheduleStream(state.items, 5, '11:00')
  assert.equal(streamAfterPlan.some(i => i.id === 'rt_d5_cafe'), false, '15:00 plan 应让同窗口 14:00 routine 自动让位')
  assert.ok(streamAfterPlan.some(i => i.id === planRes.id), '15:00 plan 应保留在活跃流中')
  assert.ok(streamAfterPlan.some(i => i.id === 'rt_d5_dinner'), '18:30 routine 超出 90 分钟窗口不应被压制')

  // 前台前瞻注入清晰区分 [计划] 与 [日常]
  const turnWithPlan = buildAppointmentTurnReminder(state, nowCtx)
  assert.ok(turnWithPlan.includes('[计划] 第5天 15:00「去旧书店挑水彩画册」（街角旧书店）'))
  assert.ok(turnWithPlan.includes('[日常] 第5天 18:30「开放厨房做晚饭」（开放厨房）'))
  assert.equal(turnWithPlan.includes('街角咖啡馆写生'), false, '被 plan 压制的 routine 不应出现在前台前瞻')

  // 4) 高优先级 appointment（14:30，默认 kind）同时压制同窗口 plan（15:00，差 30m）与 routine（14:00，差 30m）
  const aptRes = applyAppointmentTool(
    state,
    { action: 'create', day: 5, time: '14:30', title: '一起去江边喝下午茶', location: '江边咖啡馆' },
    nowCtx,
  )
  assert.equal(aptRes.ok, true)
  assert.equal(aptRes.kind, SCHEDULE_SOURCE_APPOINTMENT)
  assert.ok(aptRes.id.startsWith('apt_'))
  state = aptRes.state

  const streamAfterApt = resolveActiveScheduleStream(state.items, 5, '11:00')
  assert.ok(streamAfterApt.some(i => i.id === aptRes.id))
  assert.equal(streamAfterApt.some(i => i.id === planRes.id), false, '14:30 appointment 应让同窗口 15:00 plan 让位')
  assert.equal(streamAfterApt.some(i => i.id === 'rt_d5_cafe'), false, '14:30 appointment 应让同窗口 14:00 routine 让位')

  const turnWithApt = buildAppointmentTurnReminder(state, nowCtx)
  assert.ok(turnWithApt.includes('[约定] 第5天 14:30「一起去江边喝下午茶」（江边咖啡馆）'))
  assert.equal(turnWithApt.includes('去旧书店挑水彩画册'), false, '被 appointment 压制的 plan 不应出现在前台前瞻')
  assert.equal(turnWithApt.includes('街角咖啡馆写生'), false, '被 appointment 压制的 routine 不应出现在前台前瞻')

  // 当唯一的 plan 被 appointment 压制时，未来 36h 活跃 plan=0 且总计仅 1 条 appointment (<2) -> 水位回落触发预填充邀请
  const wlPlanSuppressed = computeScheduleWaterLevel(state, nowCtx)
  assert.equal(wlPlanSuppressed.activePlanCount, 0)
  assert.equal(wlPlanSuppressed.activeAppointmentCount, 1)
  assert.equal(wlPlanSuppressed.needsPrefill, true)

  // 再新增第 2 条未来 36h 内的 appointment（第 6 天 15:00）-> 即使 activePlan=0，plan+appointment=2 >= 2，水位充足不触发
  const apt2Res = applyAppointmentTool(
    state,
    { action: 'create', day: 6, time: '15:00', title: '美术馆看新展', location: '市美术馆' },
    nowCtx,
  )
  assert.equal(apt2Res.ok, true)
  state = apt2Res.state
  const wlTwoApts = computeScheduleWaterLevel(state, nowCtx)
  assert.equal(wlTwoApts.activePlanCount, 0)
  assert.equal(wlTwoApts.activeAppointmentCount, 2)
  assert.equal(wlTwoApts.needsPrefill, false)
  assert.equal(
    buildAppointmentSettlementSection(state, nowCtx).includes('低频动态计划预填充邀请'),
    false,
    '未来 36h 已有 2 条活跃 appointment 时水位充足，不应附带预填充邀请',
  )

  // 5) 取消高优先级 appointment（14:30）后，原被让位的 15:00 plan 自然回补（而 14:00 routine 仍受 15:00 plan 压制）
  const cancelApt1 = applyAppointmentTool(state, { action: 'cancel', id: aptRes.id }, nowCtx)
  assert.equal(cancelApt1.ok, true)
  assert.equal(cancelApt1.status, 'cancelled')
  state = cancelApt1.state
  const streamAfterCancelApt = resolveActiveScheduleStream(state.items, 5, '11:00')
  assert.ok(streamAfterCancelApt.some(i => i.id === planRes.id), '取消 appointment 后，原被压制的 plan 应自然回补')
  assert.equal(streamAfterCancelApt.some(i => i.id === 'rt_d5_cafe'), false, '回补后的 15:00 plan 仍压制 14:00 routine')

  // 6) 玩家主动推翻 plan（cancel）与 routine（cancel + reschedule）：
  //    取消 15:00 plan 后 14:00 routine 自然回补；再对 14:00 routine 调用 cancel，随后重复 ensureRoutineWindow 绝不复活
  const cancelPlan = applyAppointmentTool(state, { action: 'cancel', id: planRes.id }, nowCtx)
  assert.equal(cancelPlan.ok, true)
  assert.equal(cancelPlan.status, 'cancelled')
  state = cancelPlan.state
  assert.ok(
    resolveActiveScheduleStream(state.items, 5, '11:00').some(i => i.id === 'rt_d5_cafe'),
    '取消 plan 后未取消的 14:00 routine 应自然回补',
  )

  const cancelRoutine = applyAppointmentTool(state, { action: 'cancel', id: 'rt_d5_cafe' }, nowCtx)
  assert.equal(cancelRoutine.ok, true)
  assert.equal(cancelRoutine.status, 'cancelled')
  state = cancelRoutine.state
  assert.equal(resolveActiveScheduleStream(state.items, 5, '11:00').some(i => i.id === 'rt_d5_cafe'), false)
  assert.equal(buildAppointmentTurnReminder(state, nowCtx).includes('街角咖啡馆写生'), false)
  const reEnsured = ensureRoutineWindow(state, 5)
  assert.equal(reEnsured.added.length, 0)
  const cafeAfterReEnsure = reEnsured.state.items.find(i => i.id === 'rt_d5_cafe')
  assert.equal(cafeAfterReEnsure.status, 'cancelled', '已显式取消的 routine 经 ensureRoutineWindow 绝不复活')

  // reschedule 别名同样完整支持 plan 与 routine
  const reschedRoutine = applyAppointmentTool(
    state,
    { action: 'reschedule', id: 'rt_d5_dinner', time: '19:00', location: '客厅餐桌' },
    nowCtx,
  )
  assert.equal(reschedRoutine.ok, true)
  assert.equal(reschedRoutine.item.time, '19:00')
  assert.equal(reschedRoutine.item.location, '客厅餐桌')
  state = reschedRoutine.state

  // 7) plan 软计划超时规则：-90 <= diff <= 0 保持 due（绝不标红 overdue），diff < -90 自动淡出且不标红
  const softPlanRes = applyAppointmentTool(
    state,
    { action: 'create', kind: 'plan', day: 5, time: '13:00', title: '整理速写本', location: '客厅画架' },
    { day: 5, clock: '11:30' },
  )
  assert.equal(softPlanRes.ok, true)
  state = softPlanRes.state
  const softPlanItem = state.items.find(i => i.id === softPlanRes.id)

  const timing75Late = evaluateAppointmentTiming(softPlanItem, 5, '14:15') // diff = -75
  assert.equal(timing75Late.status, 'due', 'plan 超时 75 分钟仍属软计划已到点，不应标红 overdue')
  assert.equal(timing75Late.faded, false)
  assert.equal(isActivePendingAppointment(softPlanItem, 5, '14:15'), true)

  const timing90Late = evaluateAppointmentTiming(softPlanItem, 5, '14:30') // diff = -90
  assert.equal(timing90Late.faded, false)
  assert.notEqual(timing90Late.status, 'overdue')

  const timing91Late = evaluateAppointmentTiming(softPlanItem, 5, '14:31') // diff = -91
  assert.equal(timing91Late.faded, true, 'plan 超时 >90 分钟应自动淡出')
  assert.notEqual(timing91Late.status, 'overdue', 'plan 淡出绝不标红 overdue')
  assert.equal(isActivePendingAppointment(softPlanItem, 5, '14:31'), false)
  assert.equal(
    buildAppointmentTurnReminder(state, { day: 5, clock: '14:31' }).includes('整理速写本'),
    false,
    '超时 >90 分钟的 plan 应自动从前台前瞻消失',
  )
})

test('回归：卡包热更新致全历史 textVersion 前缀哈希漂移时，日程在重生成/回退中完整保留且与手机共享 gameData 互不覆盖', async () => {
  const gameId = 'chat-appointments-prefix-drift'
  let currentTurn = 5
  const currentKeys = {
    1: 'apt_k1_v1',
    5: 'apt_k5_v1',
    6: 'apt_k6_v1',
    7: 'apt_k7_v1',
    8: 'apt_k8_v1',
  }
  const turnRawTexts = {
    1: '开场白 v1 <initvar>day5</initvar>',
    5: '第5轮：约好今晚 19:30 在小区河边见面。',
    6: '第6轮：林微发了条微信问晚饭吃什么。',
    7: '第7轮：两人在小区河边散步完成了约定。',
    8: '第8轮初版：准备睡前聊会儿天。',
  }
  const statTurn = {
    stat_data: {
      时空: {
        累计天数: 5,
        星期: '周五',
        当前时间: '20:30',
        主角位置: '客厅画架',
        林微位置: '次卧',
        林微在场状态: '各自独处',
      },
      系统门控: { 应当注入时空: false },
    },
  }
  const outputStore = new Map()
  const attachedMedia = []
  let gameDataStore = null

  function createMockHost() {
    const tools = new Map()
    const settlementTools = new Map()
    const handlers = new Map()
    const turnSections = []
    const onTurnSettledFns = []
    const onTimelineChangedFns = []
    const tavern = {
      registerMvuController() {},
      registerWorldbookGate() {},
      registerTool(def) {
        tools.set(def.name, def)
      },
      settlementTool(def) {
        settlementTools.set(def.name, def)
      },
      settlementSection() {},
      turnSection(def) {
        turnSections.push(def)
      },
      candidateSection() {},
      handle(name, fn) {
        handlers.set(name, fn)
      },
      on() {},
      onTurnSettled(fn) {
        onTurnSettledFns.push(fn)
      },
      onTimelineChanged(fn) {
        onTimelineChangedFns.push(fn)
      },
      onGameRemoved() {},
      async getTurnState() {
        return {
          turn: currentTurn,
          textVersion: currentKeys[currentTurn] || null,
          generating: false,
          settling: false,
          settled: true,
        }
      },
      async getTurn({ turn }) {
        return {
          turn,
          textVersion: currentKeys[turn] || null,
          rawText: turnRawTexts[turn] || '',
          text: turnRawTexts[turn] || '',
          variables: statTurn,
        }
      },
      async readTranscript({ from = 1, to = currentTurn } = {}) {
        const rows = []
        for (let t = Math.max(1, from); t <= Math.min(currentTurn, to); t += 1) {
          if (turnRawTexts[t]) {
            rows.push({
              index: t - 1,
              turn: t,
              role: 'assistant',
              greeting: t === 1,
              text: turnRawTexts[t],
              sourceText: turnRawTexts[t],
              variables: statTurn,
              createdAt: 1700000000000 + t * 1000,
            })
          }
        }
        return { gameId, chatId: gameId, rows }
      },
      async attach({ turn, textVersion, item }) {
        const rec = {
          id: `media_${attachedMedia.length + 1}`,
          owner: 'linwei-mvu-controller',
          turn,
          textVersion,
          ...structuredClone(item),
          createdAt: Date.now() + attachedMedia.length,
        }
        attachedMedia.push(rec)
        return { id: rec.id }
      },
      async list({ turn } = {}) {
        return attachedMedia
          .filter(item => turn === undefined || item.turn === turn)
          .map(item => ({
            ...structuredClone(item),
            current: currentKeys[item.turn] === item.textVersion,
          }))
      },
      async readOutput({ turn }) {
        for (let t = turn; t >= 1; t -= 1) {
          const key = currentKeys[t]
          if (key && outputStore.has(`${t}:${key}`)) {
            return outputStore.get(`${t}:${key}`)
          }
        }
        return null
      },
      async publishOutput({ turn, name, value }) {
        const key = currentKeys[turn] || `auto_${turn}`
        const rec = { turn, textVersion: key, name, value: structuredClone(value) }
        outputStore.set(`${turn}:${key}`, rec)
        return { turn, textVersion: key }
      },
      async readGameData() {
        return gameDataStore ? structuredClone(gameDataStore) : null
      },
      async saveGameData({ data }) {
        gameDataStore = structuredClone(data)
      },
      async publishState() {},
      async publishStreamingMedia() {},
      async clearStreamingMedia() {},
    }
    linweiPlugin.apply({ tavern })
    return {
      tools,
      settlementTools,
      handlers,
      runAppointmentsTurnSection: async payload => {
        const sec = turnSections.find(s => s.name === 'linwei-appointments-reminder')
        return sec ? sec.text(payload) : ''
      },
      triggerTurnSettled: async payload => {
        for (const fn of onTurnSettledFns) await fn(payload)
      },
      triggerTimelineChanged: payload => {
        for (const fn of onTimelineChangedFns) fn(payload)
      },
    }
  }

  const host1 = createMockHost()
  // 第5轮：创建约定 apt_1
  const addRes = await host1.settlementTools.get('schedule_appointment').execute({
    gameId,
    turn: 5,
    arguments: { action: 'create', kind: 'appointment', day: 5, time: '19:30', title: '小区河边散步', location: '小区河边' },
  })
  assert.equal(addRes.ok, true)

  // 第6轮：手机模块写入微信并结算（验证 phone 与 appointments 共享 gameData 互不覆盖）
  currentTurn = 6
  const wechatRes = JSON.parse(
    await host1.tools.get('phone_wechat').execute({ text: '晚饭想吃面条吗？' }, { gameId }),
  )
  assert.equal(wechatRes.ok, true)
  await host1.triggerTurnSettled({ gameId, turn: 6, textVersion: currentKeys[6], variables: statTurn })

  // 第7轮：标记 apt_1 已完成
  currentTurn = 7
  const doneRes = await host1.settlementTools.get('schedule_appointment').execute({
    gameId,
    turn: 7,
    arguments: { action: 'complete', id: addRes.id },
  })
  assert.equal(doneRes.ok, true)
  await host1.triggerTurnSettled({ gameId, turn: 7, textVersion: currentKeys[7], variables: statTurn })

  // 模拟热推更新第1轮开场白导致第1~8轮全部 textVersion 前缀漂移
  turnRawTexts[1] = '开场白 v2 <initvar>day5_updated</initvar>'
  currentKeys[1] = 'apt_k1_v2'
  currentKeys[5] = 'apt_k5_v2'
  currentKeys[6] = 'apt_k6_v2'
  currentKeys[7] = 'apt_k7_v2'
  currentKeys[8] = 'apt_k8_v2_regen'
  turnRawTexts[8] = '第8轮重生成：约明天上午十点去美术馆。'
  currentTurn = 8

  // 冷重载插件后，在第8轮重生成时后台结算新增第6天约定：必须继承第7轮已完成状态，而不是重置为空初始态
  const host2 = createMockHost()
  const addNextRes = await host2.settlementTools.get('schedule_appointment').execute({
    gameId,
    turn: 8,
    arguments: { action: 'create', kind: 'appointment', day: 6, time: '10:00', title: '去市立美术馆看插画展', location: '市立美术馆' },
  })
  assert.equal(addNextRes.ok, true)

  const aptState = await host2.handlers.get('linwei-mvu-controller/appointments:state')({ gameId })
  assert.ok(
    aptState.completedAppointments.some(i => i.title === '小区河边散步'),
    '前缀漂移后重生成第8轮，第7轮已完成的「小区河边散步」必须完整保留',
  )
  assert.ok(
    aptState.appointments.some(i => i.title === '去市立美术馆看插画展'),
    '第8轮新增的「去市立美术馆看插画展」应正常存在',
  )

  // 同时验证手机微信数据毫发无损（未因 appointments 写入 gameData 而被覆盖）
  const phoneState = await host2.handlers.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(phoneState.phone.messages.length, 1, '手机微信记录应与日程归档和平共存于 gameData，绝不互相覆盖')
  assert.equal(phoneState.phone.messages[0].text, '晚饭想吃面条吗？')

  // 验证热推漂移后回退到第5轮，apt_1 应精准恢复为 pending（未完成）
  currentTurn = 5
  host2.triggerTimelineChanged({ gameId, kind: 'rollback', turn: 5, textVersion: currentKeys[5] })
  await new Promise(resolve => setTimeout(resolve, 15))
  const aptAtTurn5 = await host2.handlers.get('linwei-mvu-controller/appointments:state')({ gameId })
  assert.equal(
    aptAtTurn5.completedAppointments.some(i => i.title === '小区河边散步'),
    false,
    '回退到第5轮后，「小区河边散步」不应处于已完成状态',
  )
  assert.ok(
    aptAtTurn5.allAppointments.some(i => i.title === '小区河边散步' && i.status === 'pending'),
    '回退到第5轮应精准还原第5轮时的待办状态',
  )
})
