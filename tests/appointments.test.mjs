import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createInitialAppointmentsState,
  sanitizeAppointmentsState,
  normalizeClockTime,
  toTotalMinutes,
  evaluateAppointmentTiming,
  applyAppointmentTool,
  buildAppointmentTurnReminder,
  buildAppointmentSettlementSection,
  APPOINTMENTS_PLUGIN_NAME,
  APPOINTMENTS_OUTPUT_NAME,
  APPOINTMENTS_STATE_CHANNEL,
} from '../mvu-plugin/appointments.mjs'
import * as linweiPlugin from '../mvu-plugin/index.mjs'
import { makeBaseline } from './helpers.mjs'

test('约定工具纯逻辑：add/complete/cancel、短 ID、去重与远期静默 + 三档提醒注入', () => {
  const nowCtx = { day: 4, clock: '14:30' }
  let state = createInitialAppointmentsState()

  // 1) add（绝对 day + 可选 location + 自动补零时间）
  const r1 = applyAppointmentTool(
    state,
    { action: 'add', day: 4, time: '18:30', title: '一起吃晚饭', location: '开放厨房' },
    nowCtx,
  )
  assert.equal(r1.ok, true)
  assert.equal(r1.duplicated, false)
  assert.equal(r1.id, 'apt_1')
  assert.equal(r1.appointment.time, '18:30')
  assert.equal(r1.appointment.location, '开放厨房')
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
  assert.equal(r1Dup.state.items.length, 1)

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

  // 4) 远期约定（diff > 30）前台 0 噪音静默，后台结算可见
  assert.equal(buildAppointmentTurnReminder(state, { day: 4, clock: '17:59' }), '')
  const settleText = buildAppointmentSettlementSection(state, { day: 4, clock: '17:59' })
  assert.ok(settleText.includes('apt_1'))
  assert.ok(settleText.includes('apt_2'))
  assert.ok(settleText.includes('平时 0 调用'))

  // 5) 三档提醒精准校验
  // 5a) 临近：0 < diff <= 30（18:00 -> diff = +30）
  const approaching = buildAppointmentTurnReminder(state, { day: 4, clock: '18:00' })
  assert.ok(approaching.includes('⏰ 约定临近提醒'))
  assert.ok(approaching.includes('30 分钟'))
  assert.equal(approaching.includes('周末去逛画展'), false, '远期约定 apt_2 仍保持前台静默')

  // 5b) 到点：-60 <= diff <= 0（18:30 -> diff = 0；19:30 -> diff = -60）
  const dueExact = buildAppointmentTurnReminder(state, { day: 4, clock: '18:30' })
  assert.ok(dueExact.includes('🔔 约定到点提醒'))
  assert.ok(dueExact.includes('正好到点'))
  const dueGrace = buildAppointmentTurnReminder(state, { day: 4, clock: '19:30' })
  assert.ok(dueGrace.includes('🔔 约定到点提醒'))
  assert.ok(dueGrace.includes('60 分钟'))

  // 5c) 超时：diff < -60（19:31 -> diff = -61）
  const overdue = buildAppointmentTurnReminder(state, { day: 4, clock: '19:31' })
  assert.ok(overdue.includes('⚠️ 约定超时未履约提醒'))
  assert.ok(overdue.includes('61 分钟'))

  // 6) complete 按 id 标记完成后不再提醒
  const rComp = applyAppointmentTool(state, { action: 'complete', id: 'apt_1' }, { day: 4, clock: '18:40' })
  assert.equal(rComp.ok, true)
  assert.equal(rComp.status, 'completed')
  state = rComp.state
  assert.equal(buildAppointmentTurnReminder(state, { day: 4, clock: '19:31' }), '')

  // 7) cancel 兼容按 title 匹配
  const rCancel = applyAppointmentTool(state, { action: 'cancel', title: '逛画展' }, { day: 4, clock: '20:00' })
  assert.equal(rCancel.ok, true)
  assert.equal(rCancel.id, 'apt_2')
  assert.equal(rCancel.status, 'cancelled')
  state = rCancel.state
  assert.equal(buildAppointmentTurnReminder(state, { day: 5, clock: '09:00' }), '')

  // 8) 非法输入安全拦截
  assert.equal(applyAppointmentTool(state, { action: 'add', time: '25:00', title: '非法时间' }, nowCtx).ok, false)
  assert.equal(applyAppointmentTool(state, { action: 'complete', id: 'apt_999' }, nowCtx).ok, false)
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '17:00').label, '待办')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '18:10').label, '即将到点')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '18:45').label, '已到点')
  assert.equal(evaluateAppointmentTiming({ day: 4, time: '18:30' }, 4, '19:45').label, '已超时')
  assert.equal(normalizeClockTime('8:05'), '08:05')
  assert.equal(toTotalMinutes(2, '00:00') - toTotalMinutes(1, '23:30'), 30)
})

test('约定模块宿主集成：仅注册后台 settlementTool + 严格 (turn, textVersion) 回退/重生成/切版本同步', async () => {
  const gameId = 'game_appt_timeline'
  const foregroundTools = new Map()
  const settlementTools = new Map()
  const settlementSections = new Map()
  const turnSections = new Map()
  const handlers = new Map()
  const settledListeners = []
  const timelineListeners = []
  const publishedEvents = []

  // 模拟宿主按 (turn, textVersion) 的 output 存储与当前活跃版本映射
  const outputStore = new Map() // `${owner}:${turn}:${key}` -> value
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

  // 1) 严格隔离：schedule_appointment 仅在 settlementTools，不污染前台 foregroundTools
  assert.equal(foregroundTools.has('schedule_appointment'), false, '绝不能污染前台工具列表')
  assert.equal(settlementTools.has('schedule_appointment'), true, '应注册为后台 settlementTool')
  assert.equal(settlementSections.has('linwei-appointments-settlement'), true)
  assert.equal(turnSections.has('linwei-appointments-reminder'), true)
  assert.equal(handlers.has(`${APPOINTMENTS_PLUGIN_NAME}/appointments:state`), true)

  const apptTool = settlementTools.get('schedule_appointment')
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
    publishedEvents.some(e => e.name === APPOINTMENTS_STATE_CHANNEL && e.data?.pendingCount === 1),
    '工具写入后应通过 publishState 推送 appointments 频道',
  )

  const stateAtT2 = await getApptState({ gameId })
  assert.equal(stateAtT2.appointments.length, 1)
  assert.equal(stateAtT2.appointments[0].id, 'apt_1')
  assert.equal(stateAtT2.appointments[0].timing.label, '即将到点')

  // 3) Turn 3 (v3a) 生成前：turnSection 对比 Turn 2 时间（18:10）与 18:30 -> 注入临近提醒
  headTurn = 3
  activeKeys.set(3, 'v3a')
  turnStats.set(3, { 时空: { 累计天数: 1, 星期: '周一', 当前时间: '18:35' } })
  const fgReminderT3 = await apptTurnSec.text({ gameId, turn: 3, storyTurn: 3 })
  assert.ok(fgReminderT3.includes('⏰ 约定临近提醒'))
  assert.ok(fgReminderT3.includes('20 分钟'))

  // Turn 3 (v3a) 后台结算新增 apt_2（第 2 天 10:00 看画展）
  const addRes2 = await apptTool.execute({
    gameId,
    turn: 3,
    arguments: { action: 'add', day: 2, time: '10:00', title: '看插画展', location: '街区美术馆' },
  })
  assert.equal(addRes2.ok, true)
  assert.equal(addRes2.id, 'apt_2')
  assert.equal((await getApptState({ gameId })).appointments.length, 2)

  // 4) 重生成 Turn 3 -> 新版本 v3b：绝不泄露 v3a 的 apt_2
  activeKeys.set(3, 'v3b')
  for (const fn of timelineListeners) {
    await fn({ gameId, kind: 'regenerate', turn: 3, textVersion: 'v3b' })
  }
  const fgReminderRegen = await apptTurnSec.text({ gameId, turn: 4, storyTurn: 3 })
  assert.ok(fgReminderRegen.includes('一起在厨房吃晚饭'))
  assert.equal(fgReminderRegen.includes('看插画展'), false)

  const settleSecV3b = await apptSettleSec.text({ gameId, turn: 3 })
  assert.ok(settleSecV3b.includes('apt_1'))
  assert.equal(settleSecV3b.includes('apt_2'), false, 'v3b 后台结算绝不能看到 v3a 的 apt_2')

  // v3b 后台结算完成 apt_1
  const compV3b = await apptTool.execute({
    gameId,
    turn: 3,
    arguments: { action: 'complete', id: 'apt_1' },
  })
  assert.equal(compV3b.ok, true)
  assert.equal((await getApptState({ gameId })).appointments.length, 0)

  // 5) 切换版本回 v3a：精准还原 [apt_1, apt_2]
  activeKeys.set(3, 'v3a')
  const stateSwitchedBack = await getApptState({ gameId })
  assert.deepEqual(
    stateSwitchedBack.appointments.map(a => a.id),
    ['apt_1', 'apt_2'],
  )

  // 6) 回退到 Turn 1：清空为 0 条；回退/查看 Turn 2：精准还原 [apt_1]
  headTurn = 1
  activeKeys.delete(3)
  const beforeRollbackPub = publishedEvents.length
  for (const fn of timelineListeners) {
    await fn({ gameId, kind: 'rollback', turn: 1 })
  }
  await new Promise(r => setTimeout(r, 10))
  assert.ok(publishedEvents.length > beforeRollbackPub, '回退应触发 publishState 同步前端')
  assert.equal((await getApptState({ gameId })).appointments.length, 0)

  headTurn = 2
  assert.deepEqual(
    (await getApptState({ gameId })).appointments.map(a => a.id),
    ['apt_1'],
  )
})
