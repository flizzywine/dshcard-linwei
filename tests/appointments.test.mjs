import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createInitialAppointmentsState,
  ensureDailyRoutines,
  isWeekendDay,
  normalizeClockTime,
  toTotalMinutes,
  evaluateAppointmentTiming,
  isActivePendingAppointment,
  applyAppointmentTool,
  queryScheduleRead,
  buildAppointmentTurnReminder,
  buildAppointmentSettlementSection,
  sanitizeAppointmentsState,
  isDeprecatedSleepRoutine,
  LATE_NIGHT_TRANSITION_HINT,
  APPOINTMENTS_PLUGIN_NAME,
  APPOINTMENTS_STATE_CHANNEL,
  SCHEDULE_SOURCE_ROUTINE,
  SCHEDULE_SOURCE_APPOINTMENT,
} from '../mvu-plugin/appointments.mjs'
import { OPENING_PRESET_FRIDAY_SCHEDULE } from '../mvu-plugin/controller.mjs'
import * as linweiPlugin from '../mvu-plugin/index.mjs'

test('统一日程日常自动铺设：区分工作日与周末，且对修改/完成/删除后的日常严格幂等不复活', () => {
  // 工作日（第 1 天 周一）vs 周末（第 6 天 周六）
  assert.equal(isWeekendDay(1), false)
  assert.equal(isWeekendDay(5), false)
  assert.equal(isWeekendDay(6), true)
  assert.equal(isWeekendDay(7), true)

  let state = createInitialAppointmentsState()
  const weekdayRes = ensureDailyRoutines(state, 1)
  state = weekdayRes.state
  assert.equal(weekdayRes.added.length, 5)
  assert.ok(state.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.time === '09:00' && i.title === '画稿'))
  assert.ok(state.items.some(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.time === '14:00' && i.title === '街角咖啡馆写生'))
  assert.equal(state.items.some(i => i.day === 1 && (i.title === '睡觉' || i.id.endsWith('_sleep'))), false, '工作日日常日程不应包含睡觉节点')

  const weekendRes = ensureDailyRoutines(state, 6)
  state = weekendRes.state
  assert.equal(weekendRes.added.length, 5)
  assert.ok(state.items.some(i => i.day === 6 && i.time === '09:30' && i.title === '睡懒觉/早餐'))
  assert.ok(state.items.some(i => i.day === 6 && i.time === '14:00' && i.title === '逛展/画画'))
  assert.equal(state.items.some(i => i.day === 6 && (i.title === '睡觉' || i.id.endsWith('_sleep'))), false, '周末日常日程不应包含睡觉节点')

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

  // 2) complete 完成一条日常（09:00 画稿）
  const compRes = applyAppointmentTool(state, { action: 'complete', id: 'rt_d1_draw' }, { day: 1, clock: '11:30' })
  assert.equal(compRes.ok, true)
  assert.equal(compRes.status, 'completed')
  state = compRes.state

  // 3) delete 放弃一条日常（18:30 做晚饭）
  const delRes = applyAppointmentTool(state, { action: 'delete', id: 'rt_d1_dinner' }, { day: 1, clock: '17:00' })
  assert.equal(delRes.ok, true)
  assert.equal(delRes.status, 'cancelled')
  state = delRes.state

  // 4) 再次反复触发 ensureDailyRoutines(state, 1)：绝不覆盖改期项、绝不复活已取消/已完成项
  const reSeeded = ensureDailyRoutines(state, 1)
  assert.equal(reSeeded.added.length, 0)
  const cafeItem = reSeeded.state.items.find(i => i.id === 'rt_d1_cafe')
  const drawItem = reSeeded.state.items.find(i => i.id === 'rt_d1_draw')
  const dinnerItem = reSeeded.state.items.find(i => i.id === 'rt_d1_dinner')
  assert.equal(cafeItem.time, '15:30')
  assert.equal(cafeItem.title, '阳台水彩写生')
  assert.equal(drawItem.status, 'completed')
  assert.equal(dinnerItem.status, 'cancelled')
  assert.equal(reSeeded.state.items.filter(i => i.day === 1).length, 5)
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
  assert.equal(listDay4Routines.count, 5)

  // 5) 前瞻注入：不再受 diff <= 30 门槛限制；17:59 时 routine 超时 >90m（09:00/12:00/14:00）自动淡出，
  //    同时间 18:30 做晚饭与 apt_1 重合去重，仅注入接下来最近的 2 项（18:30 apt_1 + 22:00 洗澡），不注入远期 apt_2
  const lookahead1759 = buildAppointmentTurnReminder(state, { day: 4, clock: '17:59' })
  assert.ok(lookahead1759.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 稍后，约 31 分钟后'))
  assert.ok(lookahead1759.includes('[日常] 第4天 22:00「洗澡」（浴室） · 稍后，约 4 小时后'))
  assert.equal(lookahead1759.includes('画稿'), false, '超时 >90 分钟的 routine 应自动淡出')
  assert.equal(lookahead1759.includes('做晚饭'), false, '同时间点已有约定，日常「做晚饭」不应重复提醒')
  assert.equal(lookahead1759.includes('周末去逛画展'), false, '最近第 1 条约定 apt_1 已在 top 2 中，不应再追加 apt_2')
  assert.ok(lookahead1759.includes('schedule_read'))

  const settleText = buildAppointmentSettlementSection(state, { day: 4, clock: '17:59' })
  assert.ok(settleText.includes('apt_1'))
  assert.ok(settleText.includes('apt_2'))
  assert.ok(settleText.includes('平时 0 调用'))

  // 6) 临近提醒 + 同时间点 routine(18:30 做晚饭) 与 appointment(18:30 一起吃晚饭) 不重复刷屏
  const approaching = buildAppointmentTurnReminder(state, { day: 4, clock: '18:00' })
  assert.ok(approaching.includes('[约定] 第4天 18:30「一起吃晚饭」（开放厨房） · 即将到点，约 30 分钟后'))
  assert.ok(approaching.includes('[日常] 第4天 22:00「洗澡」（浴室） · 稍后，约 4 小时后'))
  assert.ok(approaching.includes('这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃'))
  assert.equal(approaching.includes('做晚饭'), false, '同时间点已有约定，日常「做晚饭」不应重复提醒')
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

test('第 3 号开场白（周五 11:35）日程初始化：09:00 画稿已完成、初始 0 条预置约定、前瞻注入 12:00 午饭与 14:00 写生日常', () => {
  const state = createInitialAppointmentsState(OPENING_PRESET_FRIDAY_SCHEDULE)
  const nowCtx = { day: 5, weekday: '周五', clock: '11:35' }

  // 1) 当天周五日常：09:00 画稿已完成，其余 4 项待办（不含睡觉）
  const draw = state.items.find(i => i.id === 'rt_d5_draw')
  assert.ok(draw)
  assert.equal(draw.status, 'completed')
  const pendingRoutines = state.items.filter(i => i.source === SCHEDULE_SOURCE_ROUTINE && i.status === 'pending')
  assert.equal(pendingRoutines.length, 4)

  // 2) 开局不预置任何假约定（0 条 appointment，nextSeq 保持 1），完全由正文互动后后台动态写入
  const presetAppointments = state.items.filter(i => i.source === SCHEDULE_SOURCE_APPOINTMENT)
  assert.equal(presetAppointments.length, 0)
  assert.equal(state.nextSeq, 1)

  // 3) 前台 11:35 前瞻注入：取最近 2 项日常（12:00 午饭 + 14:00 街角咖啡馆写生），无预置约定
  const reminder = buildAppointmentTurnReminder(state, nowCtx)
  assert.ok(reminder.includes('[日常] 第5天 12:00「午饭」（开放厨房） · 即将到点，约 25 分钟后'))
  assert.ok(reminder.includes('[日常] 第5天 14:00「街角咖啡馆写生」（街角咖啡馆） · 稍后，约 2.4 小时后'))
  assert.equal(reminder.includes('[约定]'), false, '开局无预置约定，不应注入任何约定条目')

  // 4) 前台只读 schedule_read 查阅今天与明天（周六）安排
  const readToday = queryScheduleRead(state, { scope: 'today' }, nowCtx)
  assert.equal(readToday.ok, true)
  assert.equal(readToday.items.filter(i => i.source === SCHEDULE_SOURCE_APPOINTMENT).length, 0)
  assert.ok(readToday.summary.includes('午饭'))
  assert.ok(readToday.summary.includes('街角咖啡馆写生'))
  assert.ok(readToday.summary.includes('画稿'))

  const readTomorrow = queryScheduleRead(state, { day: 6 }, nowCtx)
  assert.equal(readTomorrow.ok, true)
  assert.ok(readTomorrow.summary.includes('睡懒觉/早餐'), '查询第 6 天（周六）应自动展示周末日常预览')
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

test('前台 turnSection 前瞻注入专项：远期 3 小时前瞻 2 项、3 条未完成约定仅补最近 1 条且去重、routine 超时淡出、无待办 0 注入', () => {
  // 1) 无待办时 0 注入
  assert.equal(buildAppointmentTurnReminder(createInitialAppointmentsState(), { day: 5, clock: '10:00' }), '')

  // 2) 远期事项（距今 3 小时）也会取接下来 2 项前瞻注入；同时存在 3 条未完成约定时，仅额外补最近第 1 条（共 3 条）
  let state = ensureDailyRoutines(createInitialAppointmentsState(), 5).state
  // 完成 09:00 画稿、12:00 午饭，此时当前 11:00，最近 2 项日常是 14:00 写生（3 小时后）与 18:30 做晚饭（7.5 小时后）
  state = applyAppointmentTool(state, { action: 'complete', id: 'rt_d5_draw' }, { day: 5, clock: '11:00' }).state
  state = applyAppointmentTool(state, { action: 'complete', id: 'rt_d5_lunch' }, { day: 5, clock: '11:00' }).state
  // 新增 3 条未完成双方约定，均排在前 2 项日常之后
  state = applyAppointmentTool(
    state,
    { action: 'add', day: 5, time: '19:30', title: '江边夜跑', location: '江边步道' },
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
  assert.ok(bulletLines3[1].includes('[日常] 第5天 18:30「做晚饭」（开放厨房） · 稍后，约 7.5 小时后'))
  assert.ok(bulletLines3[2].includes('[约定] 第5天 19:30「江边夜跑」（江边步道） · 稍后，约 8.5 小时后'))
  assert.equal(reminder3Items.includes('美术馆看展'), false, '第 2 条未完成约定不应注入')
  assert.equal(reminder3Items.includes('看露天电影'), false, '第 3 条未完成约定不应注入')
  assert.ok(reminder3Items.includes('这是接下来临近的安排，非必须，可结合当前剧情自然选择执行、推迟或放弃'))
  assert.ok(
    reminder3Items.includes(
      '远期日程与约定仅作背景记忆参考，严禁为了赶去赴约而在本轮擅自跨时段快进；本轮只细腻展开当前时间段的场景，何时推进到后续时段交由玩家决定',
    ),
    '应包含防抢跑节奏刹车约束，禁止因远期约定擅自跨时段快进',
  )
  assert.ok(reminder3Items.includes('如需查看更多日程可调用 `schedule_read`'))

  // 3) 当最近第 1 条约定已在前 2 项中时去重（不重复也不顺延补第 2 条约定），仅输出 2 条
  //    此时 17:00：14:00 写生已超时 180 分钟（>90m）自动淡出，前 2 项变为 18:30 做晚饭 + 19:30 江边夜跑
  const reminder2Items = buildAppointmentTurnReminder(state, { day: 5, clock: '17:00' })
  const bulletLines2 = reminder2Items.split('\n').filter(line => line.startsWith('- '))
  assert.equal(bulletLines2.length, 2, '最近约定已在前 2 项中，应去重且不再补第 2 条约定')
  assert.equal(reminder2Items.includes('街角咖啡馆写生'), false, '超时 >90 分钟的 routine 应自动淡出，不占前瞻名额')
  assert.ok(bulletLines2[0].includes('[日常] 第5天 18:30「做晚饭」（开放厨房） · 稍后，约 1.5 小时后'))
  assert.ok(bulletLines2[1].includes('[约定] 第5天 19:30「江边夜跑」（江边步道） · 稍后，约 2.5 小时后'))
  assert.equal(reminder2Items.includes('美术馆看展'), false)

  // 4) routine 全部超时 >90 分钟淡出且无其他待办时，返回空字符串（0 注入）；
  //    同日超时 4 小时内的 appointment 仍保留提醒爽约，超过 4 小时或跨天则自动归档为已错过（0 注入）
  const onlyFadedRoutineState = ensureDailyRoutines(createInitialAppointmentsState(), 5).state
  assert.equal(
    buildAppointmentTurnReminder(onlyFadedRoutineState, { day: 6, clock: '02:00' }),
    '',
    '所有日常均超时 >90 分钟淡出且无其他待办时应 0 注入',
  )

  const overdueAptState = applyAppointmentTool(
    onlyFadedRoutineState,
    { action: 'add', day: 5, time: '20:00', title: '一起去夜市' },
    { day: 5, clock: '18:00' },
  ).state
  const sameDayOverdueReminder = buildAppointmentTurnReminder(overdueAptState, { day: 5, clock: '23:50' })
  assert.ok(sameDayOverdueReminder.includes('[约定] 第5天 20:00「一起去夜市」 · 已超时 230 分钟'))
  assert.equal(sameDayOverdueReminder.includes('做晚饭'), false, '已超时 >90 分钟的 18:30 做晚饭日常应已淡出')
  assert.equal(
    buildAppointmentTurnReminder(overdueAptState, { day: 6, clock: '02:00' }),
    '',
    '跨天且超时 >4 小时的约定应自动归档为已错过，不再注入前台',
  )
})

test('回归：超时 >90 分钟的日常（18:30 做晚饭 @ 21:10）自动移出状态栏待办、后台结算清单与前台前瞻，而同时间超时约定仍保留「已超时」', async () => {
  // 1) 纯函数边界校验：diff === -90（20:00）尚未淡出，diff === -91（20:01）及 21:10（diff === -160）自动淡出
  let state = ensureDailyRoutines(createInitialAppointmentsState(), 5).state
  const dinnerRoutine = state.items.find(i => i.id === 'rt_d5_dinner')
  assert.ok(dinnerRoutine && dinnerRoutine.time === '18:30' && dinnerRoutine.title === '做晚饭')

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

  // 2) 后台结算清单（settlementSection）与前台前瞻（turnSection）均在 21:10 自动过滤做晚饭等过时日常，但保留超时约定
  const settle2110 = buildAppointmentSettlementSection(state, { day: 5, clock: '21:10' })
  assert.equal(settle2110.includes('rt_d5_dinner'), false, '后台结算清单应过滤已超时 >90 分钟的 18:30 做晚饭日常')
  assert.equal(settle2110.includes('做晚饭'), false)
  assert.equal(settle2110.includes('画稿'), false)
  assert.ok(settle2110.includes('rt_d5_bath'), '未过时的 22:00 洗澡日常应保留在后台结算清单')
  assert.equal(settle2110.includes('rt_d5_sleep'), false, '日常日程已移除睡觉节点，不应出现在后台结算清单')
  assert.ok(settle2110.includes('apt_1') && settle2110.includes('已超时'), '同时间超时的双方约定应保留在后台结算清单并标「已超时」')

  const turn2110 = buildAppointmentTurnReminder(state, { day: 5, clock: '21:10' })
  assert.equal(turn2110.includes('做晚饭'), false, '前台前瞻注入应过滤已超时 >90 分钟的做晚饭日常')
  assert.ok(turn2110.includes('[约定] 第5天 18:30「一起吃晚饭」（开放厨房） · 已超时 160 分钟'))
  assert.ok(turn2110.includes('[日常] 第5天 22:00「洗澡」（浴室）'))

  // 3) 原记录保留在 state.items 中，重复铺设不会重新生成已过时日常
  const reSeeded = ensureDailyRoutines(state, 5)
  assert.equal(reSeeded.added.length, 0)
  assert.ok(reSeeded.state.items.some(i => i.id === 'rt_d5_dinner'))

  // 4) 宿主 RPC appointments:state 与 publishState 待办计数均自动过滤已淡出日常，保留超时约定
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
    ['apt_1', 'rt_d5_bath'],
    '21:10 状态栏待办列表应自动移除 09:00/12:00/14:00/18:30 过时日常，仅保留超时约定与 22:00 未过时日常',
  )
  assert.equal(rpcState.appointments.some(a => a.id === 'rt_d5_dinner'), false)
  const aptInRpc = rpcState.appointments.find(a => a.id === 'apt_1')
  assert.equal(aptInRpc.timing.status, 'overdue')
  assert.equal(aptInRpc.timing.label, '已超时')

  // publishState 推送的 pendingCount 也应与状态栏待办数严格一致（2 项）
  const lastPub = [...publishedEvents].reverse().find(e => e.name === APPOINTMENTS_STATE_CHANNEL)
  assert.ok(lastPub)
  assert.equal(lastPub.data.pendingCount, 2)

  // turn-settled 推送同样应过滤已淡出日常
  for (const fn of settledListeners) {
    await fn({ gameId, turn: 1, textVersion: 'v1' })
  }
  await new Promise(r => setTimeout(r, 10))
  const settledPub = [...publishedEvents].reverse().find(e => e.name === APPOINTMENTS_STATE_CHANNEL && e.data?.reason === 'turn-settled')
  assert.ok(settledPub)
  assert.equal(settledPub.data.pendingCount, 2)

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

test('回归：移除日常睡觉节点、深夜 >=23:00 自由翻篇轻提示与旧存档睡觉 routine 向后兼容', () => {
  // 1) 工作日与周末生成的日常日程均不再包含「睡觉」
  const weekday = ensureDailyRoutines(createInitialAppointmentsState(), 3).state
  const weekend = ensureDailyRoutines(createInitialAppointmentsState(), 7).state
  assert.equal(weekday.items.some(i => i.title === '睡觉' || i.routineKey.endsWith(':sleep')), false)
  assert.equal(weekend.items.some(i => i.title === '睡觉' || i.routineKey.endsWith(':sleep')), false)

  // 2) 23:00 前即使当日已无待办，也不注入深夜翻篇提示
  let doneTodayState = ensureDailyRoutines(createInitialAppointmentsState(), 5).state
  for (const item of doneTodayState.items) {
    doneTodayState = applyAppointmentTool(
      doneTodayState,
      { action: 'complete', id: item.id },
      { day: 5, clock: '22:40' },
    ).state
  }
  assert.equal(
    buildAppointmentTurnReminder(doneTodayState, { day: 5, clock: '22:59' }),
    '',
    '23:00 前无待办时应保持 0 注入，不注入深夜翻篇提示',
  )

  // 3) 23:00 后且当日无剩余待办时注入深夜翻篇轻提示（文案克制且不含「道晚安」「清晨」等硬框死表述）
  const lateNightEmpty = buildAppointmentTurnReminder(doneTodayState, { day: 5, clock: '23:00' })
  assert.ok(lateNightEmpty.includes(LATE_NIGHT_TRANSITION_HINT), '23:00 无待办应注入深夜翻篇轻提示')
  assert.equal(lateNightEmpty.includes('道晚安'), false, '深夜轻提示不应包含「道晚安」硬框死表述')
  assert.equal(lateNightEmpty.includes('清晨'), false, '深夜轻提示不应包含「清晨」硬框死表述')

  // 当日无剩余待办但存在次日约定时：保留次日约定前瞻并追加深夜翻篇轻提示
  const withTomorrowApt = applyAppointmentTool(
    doneTodayState,
    { action: 'add', day: 6, time: '10:30', title: '周末逛插画展', location: '市美术馆' },
    { day: 5, clock: '22:50' },
  ).state
  const lateNightWithTomorrow = buildAppointmentTurnReminder(withTomorrowApt, { day: 5, clock: '23:15' })
  assert.ok(lateNightWithTomorrow.includes('周末逛插画展'), '应保留次日约定作为背景参考')
  assert.ok(lateNightWithTomorrow.includes(LATE_NIGHT_TRANSITION_HINT), '当日无剩余待办时应追加深夜翻篇轻提示')
  assert.equal(lateNightWithTomorrow.includes('道晚安'), false)
  assert.equal(lateNightWithTomorrow.includes('清晨'), false)

  // 4) 23:00 后若当日仍有未完成约定，优先显示该约定且不注入深夜翻篇提示
  const withLateApt = applyAppointmentTool(
    doneTodayState,
    { action: 'add', day: 5, time: '23:30', title: '阳台看流星雨', location: '客厅阳台' },
    { day: 5, clock: '22:50' },
  ).state
  const lateNightWithTodayApt = buildAppointmentTurnReminder(withLateApt, { day: 5, clock: '23:05' })
  assert.ok(lateNightWithTodayApt.includes('[约定] 第5天 23:30「阳台看流星雨」（客厅阳台）'))
  assert.equal(
    lateNightWithTodayApt.includes(LATE_NIGHT_TRANSITION_HINT),
    false,
    '当日仍有未完成约定时不应注入深夜翻篇提示',
  )

  // 5) 旧存档残留的 routine 睡觉条目不会出现在活跃待办、后台结算或前台注入里，且不误伤自定义 appointment
  const legacySleepRoutine = {
    id: 'rt_d5_sleep',
    source: SCHEDULE_SOURCE_ROUTINE,
    routineKey: '5:sleep',
    day: 5,
    time: '23:30',
    title: '睡觉',
    location: '林微卧室',
    status: 'pending',
    createdDay: 5,
    createdTime: '00:00',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
  const customSleepApt = {
    id: 'apt_1',
    source: SCHEDULE_SOURCE_APPOINTMENT,
    routineKey: '',
    day: 5,
    time: '23:40',
    title: '睡觉',
    location: '林微卧室',
    status: 'pending',
    createdDay: 5,
    createdTime: '22:00',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }

  // 直接判定函数也会忽略旧 routine 睡觉，但保留自定义 appointment
  assert.equal(isDeprecatedSleepRoutine(legacySleepRoutine), true)
  assert.equal(isDeprecatedSleepRoutine(customSleepApt), false)
  assert.equal(isActivePendingAppointment(legacySleepRoutine, 5, '22:30'), false)
  assert.equal(isActivePendingAppointment(customSleepApt, 5, '22:30'), true)

  const legacyOnlyState = {
    version: 2,
    nextSeq: 1,
    seededDays: [5],
    items: [legacySleepRoutine],
  }
  const sanitizedLegacyOnly = sanitizeAppointmentsState(legacyOnlyState)
  assert.equal(sanitizedLegacyOnly.items.length, 0, '旧存档残留的 routine 睡觉条目应在清洗时移除')
  assert.ok(sanitizedLegacyOnly.seededDays.includes(5), '移除旧睡觉条目后仍保留该日 seededDays 标记')

  const legacyTurn2310 = buildAppointmentTurnReminder(legacyOnlyState, { day: 5, clock: '23:10' })
  assert.equal(legacyTurn2310.includes('睡觉'), false, '前台注入不应再显示旧存档残留的 routine 睡觉')
  assert.ok(legacyTurn2310.includes(LATE_NIGHT_TRANSITION_HINT), '旧存档仅剩睡觉 routine 时在 23:10 应视为当日无待办并触发深夜轻提示')

  const legacySettle2230 = buildAppointmentSettlementSection(legacyOnlyState, { day: 5, clock: '22:30' })
  assert.equal(legacySettle2230.includes('rt_d5_sleep'), false)
  assert.equal(legacySettle2230.includes('睡觉'), false)

  // 含玩家自定义 appointment 的旧存档：routine 睡觉被移除，自定义 appointment 完整保留
  const legacyMixedState = {
    version: 2,
    nextSeq: 2,
    seededDays: [5],
    items: [legacySleepRoutine, customSleepApt],
  }
  const mixedTurn2310 = buildAppointmentTurnReminder(legacyMixedState, { day: 5, clock: '23:10' })
  assert.ok(mixedTurn2310.includes('[约定] 第5天 23:40「睡觉」（林微卧室）'), '不应误伤玩家主动创建的自定义 appointment')
  assert.equal(mixedTurn2310.includes('[日常]'), false)
  assert.equal(mixedTurn2310.includes(LATE_NIGHT_TRANSITION_HINT), false)
})
