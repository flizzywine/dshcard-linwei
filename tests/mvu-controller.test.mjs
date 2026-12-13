import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import {
  createLinweiMvuController,
  LINWEI_MVU_CLASSIFICATION,
  advanceTimeAndDay,
  advanceCycleAndDailyState,
  modulateAffectionProposal,
  evaluateStagePromotion,
} from '../mvu-plugin/controller.mjs'
import { buildMvuCard, buildMvuCodeEntries, initialVariables, mvuUpdateEntries } from '../mvu/card-source.mjs'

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
  // Stage 1 -> 2 when affection >= 25 and 破冰谈心 === true
  const s1 = makeBaseline({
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

  // Stage 2 -> 3: café hard task auto-set when both in 街角咖啡馆 + affection >= 55 + 真诚安抚烦恼
  const s2 = makeBaseline({
    时空: { 当前时间: '14:00', 主角位置: '街角咖啡馆', 林微位置: '街角咖啡馆' },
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
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 16)
  assert.equal(LINWEI_MVU_CLASSIFICATION.coManaged.length, 4)
  for (const p of LINWEI_MVU_CLASSIFICATION.codeOnly) {
    assert.deepEqual(extCls[p], { llm: false, code: true })
  }
  for (const p of LINWEI_MVU_CLASSIFICATION.coManaged) {
    assert.deepEqual(extCls[p], { llm: true, code: true })
  }
  // Ensure [mvu_code] doc comment extraction stays scoped to each function (no cross-function leak)
  for (const entry of codeList) {
    assert.ok(entry.content.length < 8000, `${entry.comment} should stay compact (got ${entry.content.length})`)
  }
  assert.equal(mvuUpdateEntries.length, 4)
  assert.equal(buildMvuCodeEntries().length, 3)
})
