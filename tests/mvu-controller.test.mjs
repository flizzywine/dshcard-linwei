import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import {
  createLinweiMvuController,
  LINWEI_MVU_CLASSIFICATION,
  advanceTimeAndDay,
  advanceCycleAndDailyState,
  modulateAffectionProposal,
  evaluateStagePromotion,
} from '../mvu-plugin/controller.mjs'
import {
  buildMvuCard,
  buildMvuCodeEntries,
  dynamicWorldbookEntries,
  initialVariables,
  mvuUpdateEntries,
} from '../mvu/card-source.mjs'

function makeSeededRandom(seedParts) {
  let counter = 0
  const next = () => {
    const hash = createHash('sha256').update([...seedParts, String(counter++)].join('\u0000')).digest()
    return hash.readUInt32BE(0) / 0x100000000
  }
  next.pick = list => list[Math.floor(next() * list.length)]
  return next
}

function makeBaseline(overrides = {}) {
  const base = structuredClone(initialVariables)
  const stripMeta = obj => {
    if (!obj || typeof obj !== 'object') return
    if (Array.isArray(obj)) { obj.forEach(stripMeta); return }
    delete obj.$meta
    Object.values(obj).forEach(stripMeta)
  }
  stripMeta(base)
  for (const [k, v] of Object.entries(overrides)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      base[k] = { ...base[k], ...v }
    } else {
      base[k] = v
    }
  }
  return base
}

function applySet(state, set) {
  const next = structuredClone(state)
  for (const [ptr, value] of Object.entries(set || {})) {
    const segs = ptr.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
    let cur = next
    for (const seg of segs.slice(0, -1)) cur = cur[seg]
    cur[segs.at(-1)] = structuredClone(value)
  }
  return next
}

function runControllerTurn({ baseline, llmOperations = [], storyText = '', turn = 1, chatId = 'chat-1', branchId = 'main' }) {
  const ctrl = createLinweiMvuController()
  const seededRandom = ruleId => makeSeededRandom([chatId, branchId, String(turn), ruleId])
  let state = structuredClone(baseline)

  // Stage 2a: modulate
  const modOut = ctrl.modulate({
    baseline,
    state,
    llmOperations,
    toolOperations: [],
    storyText,
    turn,
    chatId,
    branchId,
    seededRandom,
  })
  const effectiveOps = modOut?.operations || llmOperations
  for (const op of effectiveOps) {
    const segs = op.path.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
    let cur = state
    for (const seg of segs.slice(0, -1)) cur = cur[seg]
    const last = segs.at(-1)
    if (op.op === 'delta') cur[last] = cur[last] + op.value
    else cur[last] = structuredClone(op.value)
  }

  // Stage 2b: tick
  const tickOut = ctrl.tick({
    baseline,
    state,
    llmOperations,
    toolOperations: [],
    appliedOperations: effectiveOps,
    storyText,
    turn,
    chatId,
    branchId,
    seededRandom,
  })
  state = applySet(state, tickOut?.set)

  // Stage 3: derive
  const deriveOut = ctrl.derive({
    baseline,
    state,
    turn,
    chatId,
    branchId,
    seededRandom,
  })
  state = applySet(state, deriveOut?.set)

  return {
    state,
    tickSet: tickOut?.set || {},
    deriveSet: deriveOut?.set || {},
    signals: [...(modOut?.signals || []), ...(tickOut?.signals || []), ...(deriveOut?.signals || [])],
    modulated: modOut?.modulated || [],
  }
}

test('常规对话未改本轮经过分钟时，tick 默认推进 +2 分钟；指定分钟时精确推进并支持跨日 24:00 进位', () => {
  const base = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '12:00', 本轮经过分钟: 30 } })
  const resDefault = runControllerTurn({ baseline: base, llmOperations: [] })
  assert.equal(resDefault.state.时空.当前时间, '12:02')
  assert.equal(resDefault.state.时空.累计天数, 1)
  assert.equal(resDefault.state.时空.星期, '周一')
  assert.equal(resDefault.state.时空.时段, '午后')

  const baseLate = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '23:50', 本轮经过分钟: 0 } })
  const resCross = runControllerTurn({
    baseline: baseLate,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 25 }],
  })
  assert.equal(resCross.state.时空.当前时间, '00:15')
  assert.equal(resCross.state.时空.累计天数, 2)
  assert.equal(resCross.state.时空.星期, '周二')
  assert.equal(resCross.state.时空.时段, '深夜')
})

test('跨日生理周期 (prev % 28) + 1 取模回绕，生理期过滤外出且 seededRandom 确定性可复现', () => {
  const base = makeBaseline({
    时空: { 累计天数: 2, 当前时间: '23:40' },
    生理周期: { 周期天数: 28, 周期阶段: '经前敏感' },
  })
  const run1 = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 40 }],
    turn: 9,
    chatId: 'session-seed-check',
  })
  const run2 = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 40 }],
    turn: 9,
    chatId: 'session-seed-check',
  })

  assert.equal(run1.state.生理周期.周期天数, 1)
  assert.equal(run1.state.生理周期.周期阶段, '生理期')
  assert.match(run1.state.生理周期.体感状态, /怕冷/)
  assert.doesNotMatch(run1.state.日程.今日作息概要, /街角咖啡馆|街区商店/, '生理期自动过滤外出写生/采买')
  assert.deepEqual(run1.state, run2.state, '同一 seed 下跨日作息与穿搭 100% 可复现')
})

test('好感度 modulate：生理期正向关怀 ×2 倍率 + 按当前阶段上限（25/55/80/100）动态封顶', () => {
  const stage1Base = makeBaseline({
    生理周期: { 周期天数: 2, 周期阶段: '生理期' },
    关系: { 好感度: 18, 阶段索引: 1, 关系阶段: '陌生合租', 阶段好感上限: 25 },
  })
  const res1 = runControllerTurn({
    baseline: stage1Base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 5 }],
    storyText: '陈言顺手泡了一杯温热的红糖姜茶递给她。',
  })
  // 18 + 5*2 = 28 -> dynamically capped to 25
  assert.equal(res1.state.关系.好感度, 25)
  assert.equal(res1.state.关系.当前阶段任务.好感达标, true)
  assert.ok(res1.signals.some(s => s.includes('×2')))
  assert.ok(res1.signals.some(s => s.includes('上限 25')))

  // Without care keywords during normal phase -> no multiplier
  const stage2Base = makeBaseline({
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 40, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const res2 = runControllerTurn({
    baseline: stage2Base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 5 }],
    storyText: '两人聊了聊最近的画稿进度。',
  })
  assert.equal(res2.state.关系.好感度, 45)
  assert.equal(res2.state.关系.当前阶段任务.好感达标, false)
})

test('硬任务自动置位（咖啡馆偶遇或约会）与四阶段自动晋升及好感达标重置', () => {
  // Stage 1 -> 2 when day >= 2, affection >= 25 and 破冰谈心 === true
  const s1 = makeBaseline({
    时空: { 累计天数: 2 },
    关系: {
      好感度: 23,
      阶段索引: 1,
      关系阶段: '陌生合租',
      阶段好感上限: 25,
      当前阶段任务: { 好感达标: false, 破冰谈心: false, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  })
  const promoted1 = runControllerTurn({
    baseline: s1,
    llmOperations: [
      { op: 'delta', path: '/stat_data/关系/好感度', value: 4 },
      { op: 'replace', path: '/stat_data/关系/当前阶段任务/破冰谈心', value: true },
    ],
  })
  assert.equal(promoted1.state.关系.好感度, 25)
  assert.equal(promoted1.state.关系.阶段索引, 2)
  assert.equal(promoted1.state.关系.关系阶段, '渐渐熟络')
  assert.equal(promoted1.state.关系.阶段好感上限, 55)
  assert.equal(promoted1.state.关系.当前阶段任务.好感达标, false, '晋升后好感 25 < 55，自动重置好感达标')

  // Stage 2 -> 3: day >= 4 + café hard task auto-set when both in 街角咖啡馆 + affection >= 55 + 真诚安抚烦恼
  const s2 = makeBaseline({
    时空: { 累计天数: 4, 当前时间: '14:00', 主角位置: '街角咖啡馆', 林微位置: '街角咖啡馆' },
    关系: {
      好感度: 55,
      阶段索引: 2,
      关系阶段: '渐渐熟络',
      阶段好感上限: 55,
      当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: true, 正式告白回应: false },
    },
  })
  const promoted2 = runControllerTurn({
    baseline: s2,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/主角位置', value: '街角咖啡馆' }],
  })
  assert.equal(promoted2.state.关系.当前阶段任务.咖啡馆偶遇或约会, true)
  assert.equal(promoted2.state.关系.阶段索引, 3)
  assert.equal(promoted2.state.关系.关系阶段, '心照不宣')
  assert.equal(promoted2.state.关系.阶段好感上限, 80)
})

test('程序硬天数门槛：第 1 天好感 25 且破冰谈心=true 也不晋升，跨日到第 2 天才晋升（并校验 2→3 满 4 天、3→4 满 7 天）', () => {
  // Day 1: affection 25 + 破冰谈心 = true -> blocked by minDayToPromote = 2
  const day1Base = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '12:08', 时段: '午后' },
    关系: {
      好感度: 25,
      阶段索引: 1,
      关系阶段: '陌生合租',
      阶段好感上限: 25,
      当前阶段任务: { 好感达标: true, 破冰谈心: false, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  })
  const blockedDay1 = runControllerTurn({
    baseline: day1Base,
    llmOperations: [{ op: 'replace', path: '/stat_data/关系/当前阶段任务/破冰谈心', value: true }],
  })
  assert.equal(blockedDay1.state.时空.累计天数, 1)
  assert.equal(blockedDay1.state.关系.当前阶段任务.破冰谈心, true)
  assert.equal(blockedDay1.state.关系.阶段索引, 1, '第 1 天未满 2 天不得晋升阶段 2')
  assert.equal(blockedDay1.state.关系.关系阶段, '陌生合租')
  assert.ok(blockedDay1.signals.some(s => s.includes('同居满 2 天')))

  // Cross midnight from Day 1 (23:50 + 20 min -> Day 2 00:10) -> promotes to Stage 2
  const preMidnightDay1 = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '23:50', 时段: '夜晚' },
    关系: {
      好感度: 25,
      阶段索引: 1,
      关系阶段: '陌生合租',
      阶段好感上限: 25,
      当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  })
  const promotedDay2 = runControllerTurn({
    baseline: preMidnightDay1,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 20 }],
  })
  assert.equal(promotedDay2.state.时空.累计天数, 2)
  assert.equal(promotedDay2.state.关系.阶段索引, 2, '跨日到第 2 天后自动晋升阶段 2')
  assert.equal(promotedDay2.state.关系.关系阶段, '渐渐熟络')
  assert.equal(promotedDay2.state.关系.阶段好感上限, 55)

  // Stage 2 -> 3 blocked on Day 3, promoted on Day 4
  const day3Base = makeBaseline({
    时空: { 累计天数: 3, 当前时间: '14:00' },
    关系: {
      好感度: 55,
      阶段索引: 2,
      关系阶段: '渐渐熟络',
      阶段好感上限: 55,
      当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: false },
    },
  })
  const blockedDay3 = runControllerTurn({ baseline: day3Base, llmOperations: [] })
  assert.equal(blockedDay3.state.关系.阶段索引, 2, '第 3 天未满 4 天不得晋升阶段 3')
  assert.ok(blockedDay3.signals.some(s => s.includes('同居满 4 天')))

  // Stage 3 -> 4 blocked on Day 6, promoted on Day 7
  const day6Base = makeBaseline({
    时空: { 累计天数: 6, 当前时间: '20:00' },
    关系: {
      好感度: 80,
      阶段索引: 3,
      关系阶段: '心照不宣',
      阶段好感上限: 80,
      当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: true },
    },
  })
  const blockedDay6 = runControllerTurn({ baseline: day6Base, llmOperations: [] })
  assert.equal(blockedDay6.state.关系.阶段索引, 3, '第 6 天未满 7 天不得晋升阶段 4')
  assert.ok(blockedDay6.signals.some(s => s.includes('同居满 7 天')))

  const day7Base = makeBaseline({
    ...day6Base,
    时空: { ...day6Base.时空, 累计天数: 7 },
  })
  const promotedDay7 = runControllerTurn({ baseline: day7Base, llmOperations: [] })
  assert.equal(promotedDay7.state.关系.阶段索引, 4, '满 7 天后晋升阶段 4')
  assert.equal(promotedDay7.state.关系.关系阶段, '正式恋爱')
  assert.equal(promotedDay7.state.关系.阶段好感上限, 100)
})

test('共同管理：林微位置默认跟随作息表、剧情覆写优先；陪伴延后说明分开后自动清空', () => {
  const base = makeBaseline({
    时空: { 当前时间: '13:25', 主角位置: '客厅沙发', 林微位置: '客厅画架' },
    日程: { 陪伴延后说明: '无' },
  })
  // Advance 10 min -> 13:35 -> afternoon slot -> 街角咖啡馆
  const autoMoved = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 }],
  })
  assert.equal(autoMoved.state.时空.林微位置, '街角咖啡馆')

  // LLM explicitly overrides 林微位置 + sets 陪伴延后说明
  const stayed = runControllerTurn({
    baseline: base,
    llmOperations: [
      { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 },
      { op: 'replace', path: '/stat_data/时空/林微位置', value: '客厅沙发' },
      { op: 'replace', path: '/stat_data/日程/陪伴延后说明', value: '先留在客厅陪陈言喝完茶' },
    ],
  })
  assert.equal(stayed.state.时空.林微位置, '客厅沙发')
  assert.equal(stayed.state.日程.陪伴延后说明, '先留在客厅陪陈言喝完茶')

  // Next turn protagonist leaves to 我的卧室 -> delay note auto-clears and Linwei resumes schedule
  const separated = runControllerTurn({
    baseline: stayed.state,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/主角位置', value: '我的卧室' }],
  })
  assert.equal(separated.state.日程.陪伴延后说明, '无')
  assert.equal(separated.state.时空.林微位置, '街角咖啡馆')
})

test('多条 [mvu_update] 拆分与从真实源码自动生成的只读 [mvu_code] 条目校验', () => {
  const card = buildMvuCard()
  const entries = card.data.character_book.entries
  const updateList = entries.filter(e => e.comment.includes('[mvu_update]'))
  const codeList = entries.filter(e => e.comment.includes('[mvu_code]'))

  assert.equal(updateList.length, 4)
  assert.deepEqual(
    updateList.map(e => e.comment),
    [
      '01_[mvu_update] 时空与移动',
      '02_[mvu_update] 关系与心境',
      '03_[mvu_update] 阶段软任务',
      '04_[mvu_update] 记忆与衣着约定',
    ],
  )

  assert.equal(codeList.length, 3)
  assert.deepEqual(
    codeList.map(e => e.comment),
    [
      '01_[mvu_code] 时空推进与跨日级联',
      '02_[mvu_code] 生理周期与每日作息',
      '03_[mvu_code] 好感动态封顶与阶段晋升',
    ],
  )

  const rawSource = readFileSync(new URL('../mvu-plugin/controller.mjs', import.meta.url), 'utf8')
  for (const fnName of [
    'advanceTimeAndDay',
    'deriveTimeSpaceFields',
    'evaluateInjectionGates',
    'advanceCycleAndDailyState',
    'deriveCycleAndScheduleFields',
    'modulateAffectionProposal',
    'evaluateStagePromotion',
    'deriveRelationshipFields',
  ]) {
    assert.ok(rawSource.includes(`export function ${fnName}`), `${fnName} exists in controller.mjs`)
    assert.ok(
      codeList.some(e => e.content.includes(`function ${fnName}`)),
      `${fnName} real source is embedded in [mvu_code]`,
    )
  }

  // Ensure classification declaration matches LINWEI_MVU_CLASSIFICATION
  const extCls = card.data.extensions.dsh_tavern.mvuClassification
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 21)
  assert.equal(LINWEI_MVU_CLASSIFICATION.coManaged.length, 4)
  for (const p of LINWEI_MVU_CLASSIFICATION.codeOnly) {
    assert.deepEqual(extCls[p], { llm: false, code: true })
  }
  for (const p of LINWEI_MVU_CLASSIFICATION.coManaged) {
    assert.deepEqual(extCls[p], { llm: true, code: true })
  }
  // Ensure [mvu_code] doc comment extraction stays scoped to each function (no cross-function leak)
  for (const entry of codeList) {
    assert.ok(entry.content.length < 9500, `${entry.comment} should stay compact (got ${entry.content.length})`)
  }
  assert.equal(mvuUpdateEntries.length, 4)
  assert.equal(dynamicWorldbookEntries.length, 5)
  assert.equal(buildMvuCodeEntries().length, 3)
  assert.equal(
    entries.some(e => e.comment === '世界观与四阶段关系设定'),
    false,
    'old static lorebook entry should be removed',
  )
})

function renderEjsTemplate(template, statData) {
  const getvar = (pathStr, opts = {}) => {
    const segs = String(pathStr || '').split('.').filter(Boolean)
    let cur = { stat_data: statData }
    for (const seg of segs) {
      if (cur === null || cur === undefined || !Object.prototype.hasOwnProperty.call(cur, seg)) {
        return opts.defaults
      }
      cur = cur[seg]
    }
    return cur === undefined ? opts.defaults : cur
  }
  let code = 'let __out = "";\n'
  const re = /<%(=)?([\s\S]*?)(-)?%>/g
  let last = 0
  let m
  while ((m = re.exec(template)) !== null) {
    const literal = template.slice(last, m.index)
    if (literal) code += `__out += ${JSON.stringify(literal)};\n`
    const isExpr = m[1] === '='
    const body = m[2]
    const trimNewline = m[3] === '-'
    if (isExpr) code += `__out += String(${body});\n`
    else code += `${body}\n`
    last = re.lastIndex
    if (trimNewline && template[last] === '\n') last += 1
  }
  const tail = template.slice(last)
  if (tail) code += `__out += ${JSON.stringify(tail)};\n`
  code += 'return __out;'
  return new Function('getvar', code)(getvar)
}

test('纯程序门控 /系统门控/*：新局短对话静默、满 5 轮防遗忘、跨时段/日程切换/地点变化/阶段晋升放行', () => {
  // 1) Normal short turn (default +2 min, same slot, same location) -> all 3 gates silent, gap increments
  let cur = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '12:00', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' } })
  for (let i = 1; i <= 5; i++) {
    const res = runControllerTurn({ baseline: cur, llmOperations: [], turn: i })
    assert.equal(res.state.系统门控.应当注入时空, false, `quiet turn ${i} should silence time-space`)
    assert.equal(res.state.系统门控.应当注入日程, false, `quiet turn ${i} should silence schedule`)
    assert.equal(res.state.系统门控.应当注入地点, false, `quiet turn ${i} should silence locations`)
    assert.equal(res.state.系统门控.距上次时空注入轮数, i)
    assert.equal(res.state.系统门控.时空注入计数, 1)
    cur = res.state
  }

  // 2) Next turn (prevGap === 5) triggers anti-forgetting time-space injection and resets gap
  const antiForget = runControllerTurn({ baseline: cur, llmOperations: [], turn: 6 })
  assert.equal(antiForget.state.系统门控.应当注入时空, true)
  assert.equal(antiForget.state.系统门控.时空注入计数, 2)
  assert.equal(antiForget.state.系统门控.距上次时空注入轮数, 0)
  assert.equal(antiForget.state.系统门控.应当注入日程, false)
  assert.equal(antiForget.state.系统门控.应当注入地点, false)

  // 3) Schedule slot switch (13:25 -> 13:35) triggers schedule + location + time-space gates
  const beforeSwitch = makeBaseline({
    时空: { 当前时间: '13:25', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' },
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
  })
  const switched = runControllerTurn({
    baseline: beforeSwitch,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 }],
  })
  assert.equal(switched.state.系统门控.应当注入日程, true)
  assert.equal(switched.state.系统门控.应当注入地点, true)
  assert.equal(switched.state.系统门控.应当注入时空, true)

  // 4) Stage promotion unlocks new locations -> triggers 应当注入地点 even without moving
  const readyPromote = makeBaseline({
    时空: { 累计天数: 2, 当前时间: '12:10', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' },
    关系: {
      好感度: 25,
      阶段索引: 1,
      关系阶段: '陌生合租',
      阶段好感上限: 25,
      当前阶段任务: { 好感达标: true, 破冰谈心: false, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 1, 应当注入日程: false, 应当注入地点: false },
  })
  const promoted = runControllerTurn({
    baseline: readyPromote,
    llmOperations: [{ op: 'replace', path: '/stat_data/关系/当前阶段任务/破冰谈心', value: true }],
  })
  assert.equal(promoted.state.关系.阶段索引, 2)
  assert.equal(promoted.state.系统门控.应当注入地点, true)
})

test('兼容旧局兜底：缺少 系统门控 顶层键时控制器安全跳过门控写入，不产生无效 replace 操作', () => {
  const legacyBaseline = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '12:00', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' },
    关系: { 好感度: 15, 阶段索引: 1, 关系阶段: '陌生合租', 阶段好感上限: 25 },
  })
  delete legacyBaseline.系统门控
  assert.deepEqual(Object.keys(legacyBaseline), ['时空', '日程', '生理周期', '关系', '记忆与扩展'])

  const res = runControllerTurn({
    baseline: legacyBaseline,
    llmOperations: [
      { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 15 },
      { op: 'delta', path: '/stat_data/关系/好感度', value: 3 },
    ],
    storyText: '两人在客厅轻松聊了几句合租作息。',
    turn: 1,
  })

  const emittedPaths = [...Object.keys(res.tickSet), ...Object.keys(res.deriveSet)]
  assert.equal(
    emittedPaths.some(p => p.includes('系统门控') || p.includes('_门控')),
    false,
    '旧局缺少 系统门控 时不得发出任何门控 replace 路径',
  )
  assert.equal('系统门控' in res.state, false)
  assert.equal(res.state.时空.当前时间, '12:15')
  assert.equal(res.state.关系.好感度, 18)
})

test('5 条 EJS 动态世界书条目：按阶段/生理周期/门控精准渲染与 0 Token 空串静默', () => {
  const byComment = Object.fromEntries(dynamicWorldbookEntries.map(e => [e.comment, e.content]))

  // 01_[动态] 当前关系阶段边界: stage 1 never leaks stage 2/3/4
  const s1State = makeBaseline({ 关系: { 阶段索引: 1 } })
  const stage1Out = renderEjsTemplate(byComment['01_[动态] 当前关系阶段边界'], s1State)
  assert.match(stage1Out, /1\/4 陌生合租/)
  assert.doesNotMatch(stage1Out, /渐渐熟络|心照不宣|正式恋爱|晚风游乐场/)

  const s3State = makeBaseline({ 关系: { 阶段索引: 3 } })
  const stage3Out = renderEjsTemplate(byComment['01_[动态] 当前关系阶段边界'], s3State)
  assert.match(stage3Out, /3\/4 心照不宣/)
  assert.doesNotMatch(stage3Out, /陌生合租|正式恋爱/)

  // 02_[动态] 当前生理体感: empty string on stable phases, non-empty on 生理期 / 经前敏感
  const stableState = makeBaseline({ 生理周期: { 周期天数: 10, 周期阶段: '卵泡期' } })
  assert.equal(renderEjsTemplate(byComment['02_[动态] 当前生理体感'], stableState).trim(), '')
  const periodState = makeBaseline({ 生理周期: { 周期天数: 2, 周期阶段: '生理期' } })
  assert.match(renderEjsTemplate(byComment['02_[动态] 当前生理体感'], periodState), /生理期/)
  const pmsState = makeBaseline({ 生理周期: { 周期天数: 27, 周期阶段: '经前敏感' } })
  assert.match(renderEjsTemplate(byComment['02_[动态] 当前生理体感'], pmsState), /经前敏感/)

  // 03 / 04 / 05 gated entries: empty string when gates are false
  const silentState = makeBaseline({
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
  })
  assert.equal(renderEjsTemplate(byComment['03_[动态] 当前时空与在场'], silentState).trim(), '')
  assert.equal(renderEjsTemplate(byComment['04_[动态] 今日日程与去向'], silentState).trim(), '')
  assert.equal(renderEjsTemplate(byComment['05_[动态] 当前可用地点'], silentState).trim(), '')

  // 03 / 04 / 05 when gates are true
  const openStateS1 = makeBaseline({
    关系: { 阶段索引: 1 },
    系统门控: { 时空注入计数: 2, 应当注入时空: true, 距上次时空注入轮数: 0, 应当注入日程: true, 应当注入地点: true },
  })
  const tsOut = renderEjsTemplate(byComment['03_[动态] 当前时空与在场'], openStateS1)
  assert.match(tsOut, /第 1 天 · 周一 12:00（午后）/)
  assert.match(tsOut, /客厅画架/)

  const schOut = renderEjsTemplate(byComment['04_[动态] 今日日程与去向'], openStateS1)
  assert.match(schOut, /今日日程与去向/)
  assert.match(schOut, /客厅画架/)

  const locOutS1 = renderEjsTemplate(byComment['05_[动态] 当前可用地点'], openStateS1)
  assert.match(locOutS1, /当前可用地点/)
  assert.doesNotMatch(locOutS1, /林微卧室|晚风游乐场/, '阶段 1 不暴露未解锁地点')

  const openStateS3 = makeBaseline({
    关系: { 阶段索引: 3 },
    时空: { 主角位置: '街角咖啡馆' },
    系统门控: { 时空注入计数: 3, 应当注入时空: true, 距上次时空注入轮数: 0, 应当注入日程: true, 应当注入地点: true },
  })
  const locOutS3 = renderEjsTemplate(byComment['05_[动态] 当前可用地点'], openStateS3)
  assert.match(locOutS3, /林微卧室/)
  assert.match(locOutS3, /街角咖啡馆/)
  assert.match(locOutS3, /晚风游乐场/)
  assert.match(locOutS3, /城市室外（街角咖啡馆）/)
})

test('03_[mvu_update] 阶段软任务（dsh-tavern 真实模板运行时）：按阶段动态渲染、不泄露他阶段、达成/阶段4静默空串', async t => {
  const softTaskEntry = mvuUpdateEntries.find(e => e.comment === '03_[mvu_update] 阶段软任务')
  assert.ok(softTaskEntry, '03_[mvu_update] 阶段软任务 should exist')

  const runtimePath = '/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/server-template-runtime.js'
  assert.equal(existsSync(runtimePath), true, 'dsh-tavern server-template-runtime.js should exist')
  const { createServerTemplateRuntime } = await import(pathToFileURL(runtimePath).href)

  let currentStatData = makeBaseline()
  const runtime = createServerTemplateRuntime({
    rpc: async method => {
      if (method === 'getFullPromptTemplateState') {
        return {
          state: {
            sessionId: 'linwei-mvu-test',
            chatId: 'linwei-mvu-test',
            stateRevision: 0,
            lifecycleRevision: 0,
            chat: [{ mes: 'opening', is_user: false, variables: [{ stat_data: structuredClone(currentStatData) }] }],
            chat_metadata: { variables: { stat_data: structuredClone(currentStatData) } },
          },
          environment: {
            name1: '陈言',
            name2: '林微',
            this_chid: '0',
            characters: [{ name: '林微', data: { name: '林微', extensions: {} } }],
            extension_settings: { regex: [], variables: { global: {} }, EjsTemplate: { enabled: true } },
            world_names: [],
            selected_world_info: [],
            worldbooks: {},
            dsh: {},
          },
        }
      }
      throw new Error(`unexpected rpc: ${method}`)
    },
  })
  t.after(() => runtime.dispose())

  async function renderWithRealRuntime(statData) {
    currentStatData = statData
    const engine = runtime.forReadOnlyProjection('linwei-mvu-test')
    const res = await engine.render(softTaskEntry.content)
    assert.equal(res.ok, true, `template render failed: ${res.error || 'unknown'}`)
    return res.text
  }

  // 1) 阶段 1 未完成 破冰谈心 -> 仅输出 破冰谈心
  const s1Todo = await renderWithRealRuntime(makeBaseline({
    关系: {
      阶段索引: 1,
      当前阶段任务: { 好感达标: false, 破冰谈心: false, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  }))
  assert.match(s1Todo, /\/关系\/当前阶段任务\/破冰谈心/)
  assert.match(s1Todo, /反例一律不算/)
  assert.doesNotMatch(s1Todo, /真诚安抚烦恼|正式告白回应/, '阶段 1 不泄露阶段 2/3 软任务')

  // 2) 阶段 1 已完成 破冰谈心 -> 渲染为空字符串（0 Token 静默）
  const s1Done = await renderWithRealRuntime(makeBaseline({
    关系: {
      阶段索引: 1,
      当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  }))
  assert.equal(s1Done.trim(), '', '阶段 1 软任务完成后应渲染为空串')

  // 3) 阶段 2 未完成 真诚安抚烦恼 -> 仅输出 真诚安抚烦恼
  const s2Todo = await renderWithRealRuntime(makeBaseline({
    关系: {
      阶段索引: 2,
      当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
  }))
  assert.match(s2Todo, /\/关系\/当前阶段任务\/真诚安抚烦恼/)
  assert.match(s2Todo, /反例一律不算/)
  assert.doesNotMatch(s2Todo, /破冰谈心|正式告白回应/, '阶段 2 不泄露阶段 1/3 软任务')

  // 4) 阶段 3 未完成 正式告白回应 -> 仅输出 正式告白回应
  const s3Todo = await renderWithRealRuntime(makeBaseline({
    关系: {
      阶段索引: 3,
      当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: false },
    },
  }))
  assert.match(s3Todo, /\/关系\/当前阶段任务\/正式告白回应/)
  assert.match(s3Todo, /反例一律不算/)
  assert.doesNotMatch(s3Todo, /破冰谈心|真诚安抚烦恼/, '阶段 3 不泄露阶段 1/2 软任务')

  // 5) 阶段 4 -> 渲染为空字符串（0 Token 静默）
  const s4Done = await renderWithRealRuntime(makeBaseline({
    关系: {
      阶段索引: 4,
      当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: true },
    },
  }))
  assert.equal(s4Done.trim(), '', '阶段 4 应渲染为空串')
})
