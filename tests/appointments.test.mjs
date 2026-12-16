import test from 'node:test'
import assert from 'node:assert/strict'
import { draft, edit, reminder, registerLinweiAppointmentsModule } from '../mvu-plugin/appointments.mjs'

const now = { gameId: 'a', day: 1, clock: '07:00', stage: 1 }
const add = { action: 'add', kind: 'appointment', day: 2, time: '17:00', title: '钟楼散步' }

test('场景跨天、同局稳定、不同局随机、窗口去重，前台只披露最近三项', () => {
  const state = draft(undefined, now)
  assert.equal(new Set(state.items.map(i => i.title)).size, 5)
  assert.deepEqual(draft(state, now), state)
  assert.notDeepEqual(draft(undefined, { ...now, gameId: 'b' }), state)
  const next = draft(state, { ...now, day: 2 })
  assert.equal(new Set(next.items.filter(i => i.day >= 2).map(i => i.title)).size, 5)
  const text = reminder(state, now)
  assert.deepEqual(state.items.filter(i => text.includes(i.title)), state.items.slice(0, 3))
})

test('迁移旧局保留约定和历史，阶段更新仅替换未经编辑的未来场景', () => {
  const old = { ...add, id: 'apt_1', status: 'pending' }
  const state = draft({ items: [old, { ...old, id: 'rt1', kind: 'routine' },
    { ...old, id: 'rt2', kind: 'routine', status: 'completed' }] }, now)
  const scene = state.items.find(i => i.draft)
  edit(state, { action: 'update', id: scene.id, title: '临时停水通知' }, now)
  const changed = draft(state, { ...now, stage: 2 })
  const ids = changed.items.map(i => i.id)
  assert.ok(ids.includes('apt_1') && ids.includes('rt2') && ids.includes(scene.id))
  assert.ok(!ids.includes('rt1'))
  assert.ok(changed.items.filter(i => i.draft).every(i => i.id.startsWith('d2-')))
})

test('操作去重、改期、拒绝坏时间、完成与取消不复活', () => {
  const state = draft(undefined, now)
  const { item } = edit(state, add, now)
  assert.equal(edit(state, add, now).duplicate, item.id)
  assert.equal(edit(state, { action: 'update', id: item.id, time: '25:30' }, now).ok, false)
  assert.equal(edit(state, { action: 'update', id: item.id, time: '18:30' }, now).item.time, '18:30')
  edit(state, { action: 'cancel', id: item.id }, now)
  edit(state, { action: 'complete', id: state.items[0].id }, now)
  assert.equal(edit(draft(state, now), { action: 'list' }, now).items.length, 5)
})

function host() {
  const records = new Map()
  const versions = ['','opening','v2','v3']
  const calls = []
  const api = {
    member(def) { this.resident = def },
    turnSection(def) { this.section = def.text },
    onTurnSettled(fn) { this.settle = fn },
    handle(_, fn) { this.view = () => fn({ gameId: 'a' }) },
    getTurnState: () => ({ turn: versions.length - 1 }),
    getTurn: ({ turn }) => ({ textVersion: versions[turn], text: '前文', variables: { stat_data: {} } }),
    getRequestContext: () => ({ input: '约钟楼' }),
    versionSignal: () => new AbortController().signal,
    readOutput({ turn }) {
      for (let t = turn; t > 0; t--) if (records.has(versions[t])) return structuredClone(records.get(versions[t]))
    },
    publishOutput({ turn, value }) { records.set(versions[turn], structuredClone({ turn, value })) },
    async runTask(task) {
      calls.push(task)
      const tool = task.tools[0]
      assert.equal((await tool.execute(add)).ok, false)
      await tool.execute({ ...add, confirmation: '确认' })
    },
  }
  registerLinweiAppointmentsModule({ tavern: api })
  return { api, calls, versions, records, run: turn => api.settle({ gameId: 'a', turn, text: '确认', textVersion: versions[turn] }) }
}

test('独立请求携带输入与正文，重复监听幂等，回退与重生成按版本读取', async () => {
  const { api, calls, versions, run } = host()
  await Promise.all([run(2), run(2)])
  assert.equal(calls.length, 1)
  assert.match(calls[0].prompt, /约钟楼.*确认/)
  api.runTask = async task => task.tools[0].execute({ action: 'cancel', id: 'event_1' })
  await run(3)
  assert.equal((await api.view()).appointments.length, 0)
  versions.pop()
  assert.equal((await api.view()).appointments.length, 1)
  versions.push('v3-new')
  api.runTask = async () => {}
  await run(3)
  assert.equal((await api.view()).appointments.length, 1)
  versions[3] = 'v3'
  assert.equal((await api.view()).appointments.length, 0)
})

test('异步失败、重生成晚到不提交半成品，后续轮仍可执行', async () => {
  const { api, records, versions, run } = host()
  const original = api.runTask
  api.runTask = async task => { await original(task); throw Error('timeout') }
  await run(2)
  const fallback = records.get('v2').value
  assert.equal(fallback.items.length, 5)
  assert.ok(fallback.items.every(i => i.kind === 'scene'))
  versions[2] = 'late'
  api.runTask = async task => { await original(task); versions[2] = 'new' }
  await run(2)
  assert.equal(records.size, 1)
  api.runTask = original
  await run(2)
  assert.ok(records.has('new'))
})

test('临时场景不进约定面板，重生成前台只读上一轮，取消与改期可追溯', async () => {
  const { api, records, run } = host()
  await run(2)
  api.runTask = async ({ tools: [tool] }) => {
    const { items } = await tool.execute({ action: 'list' })
    const id = items.find(i => i.kind === 'appointment').id
    await tool.execute({ action: 'update', id, time: '19:30' })
    await tool.execute({ action: 'add', kind: 'scene', day: 1, time: '12:01', title: '临时修伞摊', location: '街角', participants: ['林微'] })
  }
  await run(3)
  assert.equal(records.get('v2').value.items.find(i => i.kind === 'appointment').time, '17:00')
  const view = await api.view()
  assert.deepEqual(view.appointments.map(i => i.time), ['19:30'])
  assert.doesNotMatch(await api.section({ gameId: 'a', turn: 4, storyTurn: 3 }), /临时修伞摊/)
  assert.match(await api.section({ gameId: 'a', turn: 4, storyTurn: 4 }), /临时修伞摊/)
})

test('宿主取版本键时发生重生成，旧请求结果不可见', async () => {
  const { api, records, run } = host()
  await run(2)
  records.get('v2').textVersion = 'different'
  assert.equal((await api.view()).appointments.length, 1, '分叉正文相同，沿用约定')
  api.getTurn = () => ({ text: '重生成的新正文', variables: { stat_data: {} } })
  assert.deepEqual((await api.view()).appointments, [])
})

test('跨日只将起始时钟交给结算，独立任务同时接收起止日期', async () => {
  const { api, calls, run } = host()
  api.getTurn = ({ turn }) => ({
    textVersion: turn === 2 ? 'v2' : 'opening',
    variables: { stat_data: { 时空: { 累计天数: turn, 当前时间: turn === 1 ? '19:34' : '07:40' } } },
  })
  await run(2)
  const payload = JSON.parse(calls[0].prompt)
  assert.equal(payload.本轮开始, '第1天 19:34')
  assert.equal(payload.本轮结束, '第2天 07:40')
  const sections = []
  const { apply } = await import('../mvu-plugin/index.mjs')
  apply({ tavern: {
    getTurn: api.getTurn, registerMvuController() {},
    settlementSection(section) { sections.push(section) },
    settlementTool() { assert.fail('不应注册结算工具') },
  } })
  assert.deepEqual(sections.map(s => s.name), ['linwei-clock'])
  assert.match(await sections[0].text({ gameId: 'a', turn: 2 }), /第1天 19:34/)
})

test('开局直接预览底稿，逐轮复用独立成员，仅加载当前任务，旧局不要求已有成员绑定', async () => {
  const { api, calls, records, run } = host()
  const opening = await api.view()
  assert.equal(opening.scenes.length, 5)
  assert.deepEqual(opening.appointments, [])
  assert.equal(calls.length, 0)
  assert.equal(records.size, 0)
  assert.deepEqual(api.resident, { name: 'calendar', title: '日程安排' })
  const original = api.runTask
  api.runTask = async task => {
    await original(task)
    return { traceSessionId: task.gameId + ':' + task.member }
  }
  await Promise.all([run(2), run(3)])
  assert.deepEqual(calls.map(t => [t.turn, t.member, t.history]), [
    [2, 'calendar', 'current-task'], [3, 'calendar', 'current-task'],
  ])
  assert.deepEqual([...records.values()].map(r => r.value.traceSessionId), ['a:calendar', 'a:calendar'])
  assert.deepEqual((await api.view()).scenes, opening.scenes)
  assert.equal((await api.view()).appointments.length, 1)
})

test('连续取消和完成越过历史上限，补位不重排，不复用旧 id，跳时后仍有五条', () => {
  let state = draft(undefined, now)
  const retired = new Set()
  for (let n = 0; n < 90; n++) {
    const list = state.items.filter(i => i.status === 'pending')
    assert.equal(new Set(list.map(i => i.title)).size, 5)
    assert.ok(list.every(i => !retired.has(i.id)))
    const id = list[0].id
    retired.add(id)
    edit(state, { action: n % 2 ? 'cancel' : 'complete', id }, now)
    state = draft(JSON.parse(JSON.stringify(state)), now)
    assert.deepEqual(state.items.filter(i => i.status === 'pending').slice(0, 4), list.slice(1))
  }
  const jumped = draft(state, { ...now, day: 300, clock: '23:59' })
  assert.equal(jumped.items.filter(i => i.day > 300).length, 5)
})

test('旧窗口耗尽，代理取消、场景转约定后持久化五条，重读不重抽', async () => {
  const { api, records, run } = host()
  records.set('opening', { turn: 1, value: { stage: 1, through: 3, items: [] } })
  api.runTask = async ({ tools: [tool] }) => {
    const { items } = await tool.execute({ action: 'list' })
    await tool.execute({ action: 'cancel', id: items[1].id })
    await tool.execute({ ...add, action: 'update', confirmation: '确认', id: items[0].id })
  }
  await run(2)
  const saved = records.get('v2').value
  const scenes = saved.items.filter(i => i.kind === 'scene' && i.status === 'pending')
  assert.equal(scenes.length, 5)
  assert.deepEqual((await api.view()).scenes.map(({ weekday, ...item }) => item), scenes)
  assert.equal((await api.view()).appointments[0].title, add.title)
})

test('旧局分叉连续重映射版本键仍保留约定，长场景仅披露短题', async () => {
  const { api, records, run } = host()
  await run(2)
  await run(3)
  for (const [key, record] of records) {
    record.textVersion = 'fork-' + key
    delete record.value.sourceDigest
  }
  Object.assign(records.get('v3').value.items.find(i => i.draft), { draft: false, participants: [], title: '楼道停水通知：尚未发生的后续反应' })
  const view = await api.view()
  assert.equal(view.appointments.length, 1)
  assert.equal(view.scenes[0].title, '楼道停水通知：尚未发生的后续反应')
  assert.doesNotMatch(await api.section({ gameId: 'a', turn: 4 }), /尚未发生的后续反应/)
})

test('各阶段五条生活安排均有四要素，正文仅见前三条，不替陈言报名', () => {
  for (const stage of [1, 2, 3, 4]) {
    const context = { ...now, stage, weekday: '周五', clock: '23:50' }
    const state = draft(undefined, context)
    const prompt = reminder(state, context)
    assert.equal(state.items.length, 5)
    assert.match(prompt, /周六｜/)
    state.items.forEach((item, index) => {
      assert.deepEqual(item.participants, ['林微'])
      assert.ok(item.location && item.title && item.time && item.day)
      assert.equal(prompt.includes(`｜${item.location}｜林微｜${item.title}`), index < 3)
    })
  }
})

test('旧程序只更新未来未编辑底稿，保留历史、约定、改期和未记录的字段', () => {
  const item = { day: 2, time: '08:00', kind: 'scene', status: 'pending', draft: true, title: '楼道停水通知' }
  const old = { version: 3, stage: 1, cursor: 99999, items: [
    { ...item, id: 'unmodified' },
    { ...item, id: 'past', day: 1, time: '06:30' },
    { ...item, id: 'edited', draft: false, title: '取件' },
    { ...item, id: 'fixed', kind: 'appointment', draft: false, title: '喝茶' },
  ] }
  const original = structuredClone(old)
  const state = draft(old, now)
  assert.deepEqual(old, original)
  assert.ok(!state.items.some(i => i.id === 'unmodified'))
  for (const id of ['past', 'edited', 'fixed']) {
    const saved = state.items.find(i => i.id === id)
    assert.equal(saved.participants, undefined)
    assert.equal(saved.location, undefined)
  }
  assert.match(reminder(state, now), /地点未定｜参与者未记录｜喝茶/)
  assert.deepEqual(draft(state, now), state)
})

test('日程工具增查改，个人计划和共同约定保留地点和参与者，改期不改原快照', async () => {
  const { api, records, run } = host()
  const results = []
  api.runTask = async ({ tools: [tool] }) => {
    const create = { ...add, location: '南门', participants: ['林微', '陈言'] }
    results.push(await tool.execute(create))
    results.push(await tool.execute({ ...create, confirmation: '确认' }))
    results.push(await tool.execute({ ...create, kind: 'scene', confirmation: '确认' }))
    results.push(await tool.execute({ ...create, kind: 'scene', time: '12:10', participants: ['林微'], title: '取画纸' }))
    results.push(await tool.execute({ action: 'list' }))
  }
  await run(2)
  assert.deepEqual(results.map(r => r.ok), [false, true, false, true, true])
  const joint = results[1].item
  assert.deepEqual(results[4].items.find(i => i.id === joint.id), joint)
  api.runTask = async ({ tools: [tool] }) => tool.execute({ action: 'update', id: joint.id, time: '16:20' })
  await run(3)
  const view = await api.view()
  assert.deepEqual(view.appointments[0], { ...joint, draft: false, time: '16:20', weekday: '周二' })
  assert.equal(records.get('v2').value.items.find(i => i.id === joint.id).time, '17:00')
  assert.match(await api.section({ gameId: 'a', turn: 4 }), /16:20 周二｜南门｜林微、陈言｜钟楼散步/)
})

test('新增临时活动必须有地点和人物，个人计划转为约定不可沿用未经确认的信息', () => {
  const state = draft(undefined, now)
  assert.equal(edit(state, { ...add, kind: 'scene' }, now).ok, false)
  const { item } = edit(state, { action: 'update', kind: 'appointment', id: state.items[0].id }, now)
  assert.deepEqual(item.participants, [])
  assert.equal(item.location, '')
})

test('按实际星期安排工作日画稿写生和周末外出，逐日刷新、回退稳定，时间和题材都会变化', () => {
  const mornings = new Set()
  const subjects = new Set()
  for (const stage of [1, 2, 3, 4]) {
    for (const gameId of ['linwei-week', 'another-week', 'test']) {
      let state
      for (let day = 1; day <= 14; day++) {
        const weekday = '周' + '五六日一二三四'[(day - 1) % 7]
        const context = { ...now, day, weekday, stage, gameId }
        const prior = structuredClone(state)
        state = draft(state, context)
        assert.deepEqual(draft(prior, context), state)
        assert.deepEqual(draft(JSON.parse(JSON.stringify(state)), context), state)
        const future = state.items.filter(i => i.day >= day)
        assert.equal(new Set(future.map(i => i.title)).size, 5)
        const today = future.filter(i => i.day === day)
        assert.ok([2, 3].includes(today.length))
        const weekend = ['周六', '周日'].includes(weekday)
        const ranges = weekend ? [['10:15', '10:45'], ['14:45', '15:15']] : [['09:15', '09:45'], ['13:35', '14:05']]
        ranges.push(['18:30', '19:00'])
        today.forEach(({ time, title }, index) => {
          assert.ok(time >= ranges[index][0] && time <= ranges[index][1])
          assert.ok(!state.items.some(i => i.day < day && i.day >= day - 2 && i.title === title))
        })
        if (!weekend) {
          assert.equal(today[0].location, '客厅画架')
          assert.equal(today[1].location, '街角咖啡馆')
          if (stage === 1 && day === 1) {
            mornings.add(today[0].time)
            subjects.add(today[0].title)
          }
        }
      }
    }
  }
  assert.ok(mornings.size > 1 && subjects.size > 1)
})

test('周五午餐开场明确两点写生，跨日约定挤掉已生成的个人底稿，取消不复活冲突项', async () => {
  const { api } = host()
  api.getTurn = () => ({ text: '周五上午十一点三十五分，客厅落地窗透进一层清亮温和的日光。', greetingIndex: 2,
    variables: { stat_data: { 时空: { 累计天数: 5, 星期: '周五', 当前时间: '11:35' }, 关系: { 阶段索引: 2 } } } })
  const view = await api.view()
  assert.equal(view.scenes[0].time, '14:00')
  const context = { ...now, day: 5, weekday: '周五', clock: '23:20' }
  const state = draft(undefined, context)
  const target = state.items[0]
  const id = target.id
  const { item } = edit(state, { ...add, day: 6, time: target.time }, context)
  const changed = draft(state, context)
  assert.equal(changed.items.filter(i => i.draft).length, 5)
  assert.ok(!changed.items.some(i => i.id === id))
  assert.deepEqual(changed.items.find(i => i.id === item.id), item)
  edit(changed, { action: 'cancel', id: item.id }, context)
  assert.ok(!draft(changed, context).items.some(i => i.id === id))
  assert.deepEqual(draft(undefined, context).items[0], target)
  // 旧版深夜底稿与次日凌晨约定间隔只有二十分钟。
  target.day = 5
  target.time = '23:50'
  item.time = '00:10'
  assert.ok(!draft(state, context).items.some(i => i.id === id))
})

test('同轮跨多节点：普通日程宽限 90 分钟，约定同日宽限 240 分钟，归档不可再编辑', () => {
  const clock = { ...now, clock: '17:00' }
  const items = [
    ['scene', '15:30'], ['scene', '15:29'], ['routine', '15:30'], ['routine', '15:29'],
    ['appointment', '13:00'], ['appointment', '12:59'], ['appointment', '16:59'], ['appointment', '18:00'],
  ].map(([kind, time], n) => ({ id: 't' + n, day: 1, time, kind, title: '测试事项' + n, status: 'pending' }))
  const state = draft({ items }, clock)
  const text = reminder(state, clock)
  const list = edit(state, { action: 'list' }, clock).items
  for (const [n, item] of items.entries()) {
    const active = [0, 2, 4, 6, 7].includes(n)
    assert.equal(list.some(i => i.id === item.id), active)
    assert.equal(text.includes(item.title), active)
    if (!active) {
      assert.equal(state.items.find(i => i.id === item.id).status, 'archived')
      assert.equal(edit(state, { action: 'update', id: item.id, day: 2 }, clock).ok, false)
    }
  }
  assert.match(text, /可能错过约定：.*测试事项4.*测试事项6/)
  assert.match(text, /已有约定：.*测试事项7/)
  const previews = list.filter(i => i.draft)
  assert.equal(previews.length, 5)
  assert.equal(previews.filter(i => text.includes(i.title)).length, 3)
  const later = draft(state, { ...clock, clock: '17:01' })
  assert.deepEqual(later.items.filter(i => i.id.startsWith('t') && i.status === 'pending').map(i => i.id), ['t6', 't7'])
  assert.deepEqual(draft({ items }, clock), state)
  const midnight = draft({ items: items.slice(0, 2).map((i, n) =>
    ({ ...i, time: '23:59', kind: n ? 'appointment' : 'scene' })) }, { ...now, day: 2, clock: '00:00' })
  assert.equal(midnight.items.find(i => i.id === 't1').status, 'archived')
  assert.equal(midnight.items.find(i => i.id === 't0').status, 'pending')
})

test('面板、前瞻和后台按分支时钟恢复，不能无依据取消逾期约定', async () => {
  const { api, records, run, versions } = host()
  const get = api.getTurn
  let clock = '15:30'
  api.getTurn = args => ({ ...get(args), variables: { stat_data: { 时空: { 累计天数: 1, 当前时间: clock } } } })
  records.set('opening', { turn: 1, value: { stage: 1, items: [
    { id: 'a', day: 1, time: '13:00', title: '拼图', kind: 'appointment', status: 'pending' },
    { id: 'b', day: 1, time: '14:00', title: '写生', kind: 'scene', status: 'pending' },
  ] } })
  let result
  api.runTask = async ({ tools: [tool] }) => { result = await tool.execute({ action: 'cancel', id: 'a' }) }
  await run(2)
  assert.equal(result.ok, false)
  assert.equal((await api.view()).recentScenes.length, 1)
  assert.equal((await api.view()).scenes.length, 5)
  clock = '17:01'
  await run(3)
  assert.equal((await api.view()).appointments.length, 0)
  assert.equal((await api.view()).recentScenes.length, 0)
  versions.pop()
  clock = '15:30'
  assert.equal((await api.view()).appointments.length, 1)
  versions.push('regen')
  await run(3)
  assert.match(await api.section({ gameId: 'a', turn: 4 }), /可能错过约定：.*拼图/)
})
