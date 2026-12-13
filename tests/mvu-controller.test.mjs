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
  resolveLinweiWorldbookGate,
} from '../mvu-plugin/controller.mjs'
import * as linweiPlugin from '../mvu-plugin/index.mjs'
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

test('世界书拆分校验：6 条纯中文 [mvu_update]、9 条纯中文门控条目、2 条极简插值条目与 4 条只读 [mvu_code]', () => {
  const card = buildMvuCard()
  const entries = card.data.character_book.entries
  const updateList = entries.filter(e => e.comment.includes('[mvu_update]'))
  const codeList = entries.filter(e => e.comment.includes('[mvu_code]'))

  assert.equal(entries.length, 22)
  assert.equal(new Set(entries.map(e => e.id)).size, entries.length, '所有世界书条目 id 唯一')

  assert.equal(updateList.length, 6)
  assert.deepEqual(
    updateList.map(e => ({ comment: e.comment, enabled: e.enabled })),
    [
      { comment: '01_[mvu_update] 时空与移动', enabled: true },
      { comment: '02_[mvu_update] 关系与心境', enabled: true },
      { comment: '03a_[mvu_update] 阶段1软任务·破冰谈心', enabled: false },
      { comment: '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼', enabled: false },
      { comment: '03c_[mvu_update] 阶段3软任务·正式告白回应', enabled: false },
      { comment: '04_[mvu_update] 记忆与衣着约定', enabled: true },
    ],
  )
  for (const entry of updateList) {
    assert.equal(entry.content.includes('<%'), false, `${entry.comment} 应为纯中文零 EJS`)
    assert.doesNotMatch(
      entry.content,
      /mvu_submit_update|operations|op=|JSON\s*Patch|整对象替换|精确路径/i,
      `${entry.comment} 不应包含引擎底层协议套话`,
    )
  }

  assert.equal(dynamicWorldbookEntries.length, 11)
  const dynamicInCard = entries.filter(e => dynamicWorldbookEntries.some(d => d.comment === e.comment))
  assert.equal(dynamicInCard.length, 11)
  for (const entry of dynamicInCard) {
    assert.equal(entry.enabled, false, `${entry.comment} 默认应为 enabled: false，由 gate 动态控制`)
  }

  const pureChineseDynamicComments = [
    '[阶段1] 陌生合租边界',
    '[阶段2] 渐渐熟络边界',
    '[阶段3] 心照不宣边界',
    '[阶段4] 正式恋爱边界',
    '[生理] 生理期体感',
    '[生理] 经前敏感体感',
    '[地点] 公寓与基础城市场景',
    '[地点] 街角咖啡馆',
    '[地点] 晚风游乐场',
  ]
  for (const comment of pureChineseDynamicComments) {
    const entry = dynamicInCard.find(e => e.comment === comment)
    assert.ok(entry, `${comment} 应存在`)
    assert.equal(entry.content.includes('<%'), false, `${comment} 应为纯中文零 EJS`)
  }

  for (const comment of ['[时空] 当前时空与在场', '[日程] 今日日程与去向']) {
    const entry = dynamicInCard.find(e => e.comment === comment)
    assert.ok(entry, `${comment} 应存在`)
    assert.equal(entry.content.includes('应当注入'), false, `${comment} 不应包含外层 if 门控判断`)
  }

  assert.equal(codeList.length, 4)
  assert.deepEqual(
    codeList.map(e => e.comment),
    [
      '01_[mvu_code] 时空推进与跨日级联',
      '02_[mvu_code] 生理周期与每日作息',
      '03_[mvu_code] 好感动态封顶与阶段晋升',
      '04_[mvu_code] 世界书动态开关门控',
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
    'resolveLinweiWorldbookGate',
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
  assert.equal(mvuUpdateEntries.length, 6)
  assert.equal(buildMvuCodeEntries().length, 4)
  assert.equal(
    entries.some(e => e.comment === '世界观与四阶段关系设定'),
    false,
    'old static lorebook entry should be removed',
  )
})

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

test('resolveLinweiWorldbookGate：前后台精准开关控制（阶段 1-4 / 生理期 / 系统门控 / 软任务完成前后 / 旧局兜底）', () => {
  // Verify plugin entry registers both controller and worldbook gate
  let registeredController = null
  let registeredGate = null
  linweiPlugin.apply({
    tavern: {
      registerMvuController(ctrl) { registeredController = ctrl },
      registerWorldbookGate(fn) { registeredGate = fn },
    },
  })
  assert.equal(registeredController?.name, 'linwei-mvu-controller')
  assert.equal(registeredGate, resolveLinweiWorldbookGate)

  // 1) Foreground: stages 1-4 toggle exactly one boundary & unlock location entries progressively
  for (const stageIdx of [1, 2, 3, 4]) {
    const statData = makeBaseline({
      关系: { 阶段索引: stageIdx },
      生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
      系统门控: { 时空注入计数: 1, 应当注入时空: true, 距上次时空注入轮数: 0, 应当注入日程: true, 应当注入地点: true },
    })
    const fg = resolveLinweiWorldbookGate({ stage: 'foreground', statData })
    assert.equal(fg['[阶段1] 陌生合租边界'], stageIdx === 1)
    assert.equal(fg['[阶段2] 渐渐熟络边界'], stageIdx === 2)
    assert.equal(fg['[阶段3] 心照不宣边界'], stageIdx === 3)
    assert.equal(fg['[阶段4] 正式恋爱边界'], stageIdx === 4)
    assert.equal(fg['[生理] 生理期体感'], false)
    assert.equal(fg['[生理] 经前敏感体感'], false)
    assert.equal(fg['[时空] 当前时空与在场'], true)
    assert.equal(fg['[日程] 今日日程与去向'], true)
    assert.equal(fg['[地点] 公寓与基础城市场景'], true)
    assert.equal(fg['[地点] 街角咖啡馆'], stageIdx >= 2)
    assert.equal(fg['[地点] 晚风游乐场'], stageIdx >= 3)
  }

  // 2) Foreground: physiological cycle phases
  const fgPeriod = resolveLinweiWorldbookGate({
    stage: 'foreground',
    statData: makeBaseline({ 生理周期: { 周期天数: 2, 周期阶段: '生理期' } }),
  })
  assert.equal(fgPeriod['[生理] 生理期体感'], true)
  assert.equal(fgPeriod['[生理] 经前敏感体感'], false)

  const fgPms = resolveLinweiWorldbookGate({
    stage: 'foreground',
    statData: makeBaseline({ 生理周期: { 周期天数: 27, 周期阶段: '经前敏感' } }),
  })
  assert.equal(fgPms['[生理] 生理期体感'], false)
  assert.equal(fgPms['[生理] 经前敏感体感'], true)

  const fgStable = resolveLinweiWorldbookGate({
    stage: 'foreground',
    statData: makeBaseline({ 生理周期: { 周期天数: 15, 周期阶段: '排卵期' } }),
  })
  assert.equal(fgStable['[生理] 生理期体感'], false)
  assert.equal(fgStable['[生理] 经前敏感体感'], false)

  // 3) Foreground: gate flags false -> time-space, schedule, and all 3 locations off even at stage 4
  const fgMuted = resolveLinweiWorldbookGate({
    stage: 'foreground',
    statData: makeBaseline({
      关系: { 阶段索引: 4 },
      系统门控: { 时空注入计数: 3, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
    }),
  })
  assert.equal(fgMuted['[时空] 当前时空与在场'], false)
  assert.equal(fgMuted['[日程] 今日日程与去向'], false)
  assert.equal(fgMuted['[地点] 公寓与基础城市场景'], false)
  assert.equal(fgMuted['[地点] 街角咖啡馆'], false)
  assert.equal(fgMuted['[地点] 晚风游乐场'], false)

  // 4) Foreground: legacy chat without 系统门控 falls back to injecting time/schedule/locations
  const legacyStat = makeBaseline({ 关系: { 阶段索引: 2 } })
  delete legacyStat.系统门控
  const fgLegacy = resolveLinweiWorldbookGate({ stage: 'foreground', statData: legacyStat })
  assert.equal(fgLegacy['[时空] 当前时空与在场'], true)
  assert.equal(fgLegacy['[日程] 今日日程与去向'], true)
  assert.equal(fgLegacy['[地点] 公寓与基础城市场景'], true)
  assert.equal(fgLegacy['[地点] 街角咖啡馆'], true)
  assert.equal(fgLegacy['[地点] 晚风游乐场'], false)

  // 5) Settlement: soft-task [mvu_update] entries (03a/03b/03c) before & after completion, and stage 4
  const s1Todo = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 1,
        当前阶段任务: { 好感达标: false, 破冰谈心: false, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
      },
    }),
  })
  assert.deepEqual(s1Todo, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': true,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })

  const s1Done = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 1,
        当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
      },
    }),
  })
  assert.deepEqual(s1Done, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })

  const s2Todo = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 2,
        当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
      },
    }),
  })
  assert.deepEqual(s2Todo, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': true,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })

  const s2Done = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 2,
        当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: true, 正式告白回应: false },
      },
    }),
  })
  assert.deepEqual(s2Done, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })

  const s3Todo = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 3,
        当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: false },
      },
    }),
  })
  assert.deepEqual(s3Todo, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': true,
  })

  const s3Done = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 3,
        当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: true },
      },
    }),
  })
  assert.deepEqual(s3Done, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })

  const s4 = resolveLinweiWorldbookGate({
    stage: 'settlement',
    statData: makeBaseline({
      关系: {
        阶段索引: 4,
        当前阶段任务: { 好感达标: true, 破冰谈心: true, 咖啡馆偶遇或约会: true, 真诚安抚烦恼: true, 正式告白回应: true },
      },
    }),
  })
  assert.deepEqual(s4, {
    '03a_[mvu_update] 阶段1软任务·破冰谈心': false,
    '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼': false,
    '03c_[mvu_update] 阶段3软任务·正式告白回应': false,
  })
})

test('2 条极简插值世界书条目（dsh-tavern 真实 server-template-runtime）：渲染零报错且插值准确', async t => {
  const timeSpaceEntry = dynamicWorldbookEntries.find(e => e.comment === '[时空] 当前时空与在场')
  const scheduleEntry = dynamicWorldbookEntries.find(e => e.comment === '[日程] 今日日程与去向')
  assert.ok(timeSpaceEntry, '[时空] 当前时空与在场 should exist')
  assert.ok(scheduleEntry, '[日程] 今日日程与去向 should exist')

  const runtimeCandidates = [
    '/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/server-template-runtime.js',
    '/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/server-template-runtime.js',
  ]
  const runtimePath = runtimeCandidates.find(p => existsSync(p))
  assert.ok(runtimePath, 'dsh-tavern server-template-runtime.js should exist')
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

  async function renderWithRealRuntime(template, statData) {
    currentStatData = statData
    const engine = runtime.forReadOnlyProjection('linwei-mvu-test')
    const res = await engine.render(template)
    assert.equal(res.ok, true, `template render failed: ${res.error || 'unknown'}`)
    return res.text
  }

  // 1) 同处一室 + 无延后陪伴
  const togetherState = makeBaseline({
    时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:00', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架', 是否同处一室: true },
    日程: { 林微当前去向: '在客厅画架旁赶插画商稿', 林微在场状态: '同处一室', 陪伴延后说明: '无' },
  })
  const ts1 = await renderWithRealRuntime(timeSpaceEntry.content, togetherState)
  assert.match(ts1, /第 1 天 · 周一 12:00（午后）/)
  assert.match(ts1, /陈言在「客厅画架」，林微在「客厅画架」（同处一室）/)

  const sch1 = await renderWithRealRuntime(scheduleEntry.content, togetherState)
  assert.match(sch1, /【今日日程与去向】林微当前：在客厅画架旁赶插画商稿/)
  assert.doesNotMatch(sch1, /延后陪伴/)
  assert.match(sch1, /今日作息：/)

  // 2) 各自独处 + 有延后陪伴说明
  const separateState = makeBaseline({
    时空: { 累计天数: 3, 星期: '周三', 当前时间: '15:10', 时段: '午后', 主角位置: '客厅沙发', 林微位置: '街角咖啡馆', 是否同处一室: false },
    日程: { 林微当前去向: '在客厅沙发陪伴陈言（推迟去咖啡馆，先喝完热茶）', 林微在场状态: '各自独处', 陪伴延后说明: '推迟去咖啡馆，先喝完热茶' },
  })
  const ts2 = await renderWithRealRuntime(timeSpaceEntry.content, separateState)
  assert.match(ts2, /第 3 天 · 周三 15:10（午后）/)
  assert.match(ts2, /陈言在「客厅沙发」，林微在「街角咖啡馆」（各自独处）/)

  const sch2 = await renderWithRealRuntime(scheduleEntry.content, separateState)
  assert.match(sch2, /（延后陪伴：推迟去咖啡馆，先喝完热茶）/)
  assert.match(sch2, /今日作息：/)
})

test('mvuVisibility unlisted：/系统门控/* 变更从变量更新回执与展示视图彻底隐藏，正常变量变更不受影响', async () => {
  const visCandidates = [
    '/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/mvu-visibility.js',
    '/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/mvu-visibility.js',
  ]
  const visPath = visCandidates.find(p => existsSync(p))
  assert.ok(visPath, 'dsh-tavern mvu-visibility.js should exist')
  const {
    extractCardMvuVisibility,
    maskMvuReceipt,
    maskMvuStatDataForDisplay,
  } = await import(pathToFileURL(visPath).href)

  const card = buildMvuCard()
  assert.deepEqual(card.data.extensions.dsh_tavern.mvuVisibility, { '/系统门控': 'unlisted' })
  const visibility = extractCardMvuVisibility(card)
  assert.ok(visibility && visibility['/系统门控'], 'extractCardMvuVisibility 应提取 /系统门控 规则')
  assert.equal(visibility['/系统门控'].mode, 'unlisted')

  // 1) Mixed receipt: /系统门控/* completely stripped from changes & sideEffects; normal changes preserved
  const mixedReceipt = {
    status: 'updated',
    changes: [
      { path: '/stat_data/时空/当前时间', operation: 'replace', before: '12:00', after: '12:02' },
      { path: '/stat_data/关系/好感度', operation: 'replace', before: '15', after: '18' },
      { path: '/stat_data/系统门控/应当注入时空', operation: 'replace', before: 'true', after: 'false' },
      { path: '/stat_data/系统门控/距上次时空注入轮数', operation: 'replace', before: '0', after: '1' },
      { path: '/stat_data/系统门控/应当注入日程', operation: 'replace', before: 'true', after: 'false' },
      { path: '/stat_data/系统门控/应当注入地点', operation: 'replace', before: 'true', after: 'false' },
      { path: '/系统门控/时空注入计数', operation: 'replace', before: '1', after: '2' },
    ],
    sideEffects: [
      { path: '/stat_data/系统门控/距上次时空注入轮数', operation: 'replace', before: '0', after: '1' },
      { path: '/stat_data/时空/时段', operation: 'replace', before: '上午', after: '午后' },
    ],
  }
  const maskedMixed = maskMvuReceipt(mixedReceipt, visibility)
  assert.equal(maskedMixed.status, 'updated')
  assert.deepEqual(
    maskedMixed.changes.map(c => c.path),
    ['/stat_data/时空/当前时间', '/stat_data/关系/好感度'],
    '回执 changes 中 /系统门控/* 全部消失，正常变量完整保留',
  )
  assert.deepEqual(
    maskedMixed.sideEffects.map(c => c.path),
    ['/stat_data/时空/时段'],
    '回执 sideEffects 中 /系统门控/* 全部消失，正常派生变量完整保留',
  )

  // 2) Gate-only receipt: status degrades to unchanged with empty changes
  const gateOnlyReceipt = {
    status: 'updated',
    changes: [
      { path: '/stat_data/系统门控/应当注入时空', operation: 'replace', before: 'true', after: 'false' },
      { path: '/stat_data/系统门控/距上次时空注入轮数', operation: 'replace', before: '0', after: '1' },
    ],
  }
  const maskedGateOnly = maskMvuReceipt(gateOnlyReceipt, visibility)
  assert.equal(maskedGateOnly.status, 'unchanged')
  assert.deepEqual(maskedGateOnly.changes, [])

  // 3) Display stat_data omits 整个 系统门控 子树
  const displayStat = maskMvuStatDataForDisplay(makeBaseline(), visibility)
  assert.equal('系统门控' in displayStat, false, '展示视图应完全省略 系统门控 子树')
  assert.ok(displayStat.时空 && displayStat.日程 && displayStat.生理周期 && displayStat.关系 && displayStat.记忆与扩展)
})

function runForceDeriveTurn({ baseline, forceOperations = [], turn = 1, chatId = 'chat-force', branchId = 'main' }) {
  const ctrl = createLinweiMvuController()
  const seededRandom = ruleId => makeSeededRandom([chatId, branchId, String(turn), ruleId])
  let state = structuredClone(baseline)
  const explicitPaths = []
  for (const op of forceOperations) {
    explicitPaths.push(op.path)
    const segs = op.path.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
    let cur = state
    for (const seg of segs.slice(0, -1)) cur = cur[seg]
    cur[segs.at(-1)] = structuredClone(op.value)
  }

  // /force skips modulate & tick, runs only derive with explicit-path protection
  const deriveOut = ctrl.derive({
    baseline,
    state,
    turn,
    chatId,
    branchId,
    seededRandom,
    forceBypass: true,
    explicitPaths,
  })
  const explicitNorm = new Set(explicitPaths.map(p => p.replace(/^\/stat_data\//, '/')))
  const filteredSet = {}
  for (const [ptr, val] of Object.entries(deriveOut?.set || {})) {
    const norm = ptr.replace(/^\/stat_data\//, '/')
    if (explicitNorm.has(norm)) continue
    filteredSet[ptr] = val
  }
  state = applySet(state, filteredSet)
  return { state, deriveSet: filteredSet }
}

test('/force 跳过 tick 仅跑 derive：改累计天数=4/阶段=3/好感=65 时联动生理周期日=2/生理期/周四/心照不宣/上限80，并点亮对应世界书', () => {
  const base = makeBaseline({
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
  })
  const res = runForceDeriveTurn({
    baseline: base,
    forceOperations: [
      { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
      { op: 'replace', path: '/stat_data/关系/阶段索引', value: 3 },
      { op: 'replace', path: '/stat_data/关系/好感度', value: 65 },
    ],
  })

  assert.equal(res.state.时空.累计天数, 4)
  assert.equal(res.state.时空.星期, '周四')
  assert.equal(res.state.生理周期.周期天数, 2, '第1天=27 -> 第4天应联动为周期第2天')
  assert.equal(res.state.生理周期.周期阶段, '生理期')
  assert.match(res.state.生理周期.体感状态, /怕冷/)
  assert.equal(res.state.关系.关系阶段, '心照不宣')
  assert.equal(res.state.关系.阶段好感上限, 80)
  assert.equal(res.state.关系.当前阶段任务.好感达标, false)
  assert.equal(res.state.系统门控.应当注入时空, true)
  assert.equal(res.state.系统门控.应当注入日程, true)
  assert.equal(res.state.系统门控.应当注入地点, true)

  const fgGate = resolveLinweiWorldbookGate({ stage: 'foreground', statData: res.state })
  assert.equal(fgGate['[生理] 生理期体感'], true, 'registerWorldbookGate 应点亮生理期体感')
  assert.equal(fgGate['[生理] 经前敏感体感'], false)
  assert.equal(fgGate['[阶段3] 心照不宣边界'], true, 'registerWorldbookGate 应点亮阶段3边界')
  assert.equal(fgGate['[阶段1] 陌生合租边界'], false)
  assert.equal(fgGate['[地点] 街角咖啡馆'], true)
  assert.equal(fgGate['[地点] 晚风游乐场'], true)
})

test('/force 显式修改周期天数=15（单改或同改天数）：保留显式周期天数=15 且联动平稳体感，不触发经期世界书', () => {
  // Case 1: Only override 周期天数 = 15
  const base = makeBaseline()
  const onlyCycle = runForceDeriveTurn({
    baseline: base,
    forceOperations: [{ op: 'replace', path: '/stat_data/生理周期/周期天数', value: 15 }],
  })
  assert.equal(onlyCycle.state.生理周期.周期天数, 15)
  assert.equal(onlyCycle.state.生理周期.周期阶段, '排卵期')
  assert.equal(onlyCycle.state.生理周期.体感状态, '平稳')
  const gate1 = resolveLinweiWorldbookGate({ stage: 'foreground', statData: onlyCycle.state })
  assert.equal(gate1['[生理] 生理期体感'], false)
  assert.equal(gate1['[生理] 经前敏感体感'], false)

  // Case 2: Override BOTH 累计天数 = 4 AND 周期天数 = 15 -> 15 must NOT be overwritten by day-based 2
  const bothChanged = runForceDeriveTurn({
    baseline: base,
    forceOperations: [
      { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
      { op: 'replace', path: '/stat_data/生理周期/周期天数', value: 15 },
    ],
  })
  assert.equal(bothChanged.state.时空.累计天数, 4)
  assert.equal(bothChanged.state.时空.星期, '周四')
  assert.equal(bothChanged.state.生理周期.周期天数, 15, '显式指定的周期天数 15 必须优先于天数推算值 2')
  assert.equal(bothChanged.state.生理周期.周期阶段, '排卵期')
  assert.equal(bothChanged.state.生理周期.体感状态, '平稳')
  const gate2 = resolveLinweiWorldbookGate({ stage: 'foreground', statData: bothChanged.state })
  assert.equal(gate2['[生理] 生理期体感'], false)
  assert.equal(gate2['[生理] 经前敏感体感'], false)

  // Case 3: Legacy chat without 系统门控 under /force does not emit 系统门控 writes
  const legacyBase = makeBaseline()
  delete legacyBase.系统门控
  const legacyForce = runForceDeriveTurn({
    baseline: legacyBase,
    forceOperations: [{ op: 'replace', path: '/stat_data/时空/累计天数', value: 4 }],
  })
  assert.equal(legacyForce.state.生理周期.周期天数, 2)
  assert.equal(legacyForce.state.生理周期.周期阶段, '生理期')
  assert.equal('系统门控' in legacyForce.state, false)
})
