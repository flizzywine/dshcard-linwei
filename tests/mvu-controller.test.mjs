import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import vm from 'node:vm'
import {
  createLinweiMvuController,
  LINWEI_MVU_CLASSIFICATION,
  LINWEI_MVU_DERIVED,
  LINWEI_MVU_FOREGROUND_HIDDEN,
  advanceTimeAndDay,
  advanceCycleAndDailyState,
  modulateAffectionProposal,
  evaluateStagePromotion,
  resolveLinweiWorldbookGate,
  OPENING_PRESET_DEFAULT,
  OPENING_PRESET_AFTERNOON_PHONE,
  detectLinweiOpeningPreset,
  buildAfternoonPhoneInitialVariables,
} from '../mvu-plugin/controller.mjs'
import {
  createInitialPhoneState,
  extractLinweiPhoneContext,
  sanitizePhoneState,
  applyLinweiWechatTool,
  applyLinweiMomentTool,
  applyPlayerWechatMessage,
  applyPlayerMomentAction,
  applyPlayerAlbumSnap,
  buildPhoneTurnReminder,
  sanitizeWechatCandidateText,
  sanitizeWechatCandidates,
  buildWechatCandidateGuidance,
  buildPhoneCandidateSection,
  parsePlayerPhoneInput,
  PHONE_MEDIA_WECHAT_KIND,
  PHONE_MEDIA_MOMENT_KIND,
  buildInlineAnchorFromPrefix,
  buildWechatMediaItem,
  buildMomentMediaItem,
} from '../mvu-plugin/phone.mjs'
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
import {
  buildMvuCard,
  buildMvuCodeEntries,
  dynamicWorldbookEntries,
  initialVariables,
  afternoonPhoneInitialVariables,
  afternoonPhoneGreetingBody,
  afternoonPhoneGreeting,
  mvuUpdateEntries,
} from '../mvu/card-source.mjs'

function resolveDshTavernDomainModule(relPath) {
  const candidates = [
    `/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/${relPath}`,
    `/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/${relPath}`,
  ]
  const found = candidates.find(p => existsSync(p))
  assert.ok(found, `dsh-tavern domain module ${relPath} should exist`)
  return found
}

const {
  buildMvuDependencyGraph,
  compileMvuDerivedGraph,
  mergeDerivedAutoClassification,
} = await import(pathToFileURL(resolveDshTavernDomainModule('mvu-derived-graph.js')).href)
const {
  createMvuSettlementModule,
  createMvuBackgroundTaskFrame,
  projectMvuBackgroundRequest,
} = await import(
  pathToFileURL(resolveDshTavernDomainModule('mvu-background-settlement.js')).href,
)
const { isCodeOwnedPath, isCoManagedPath } = await import(
  pathToFileURL(resolveDshTavernDomainModule('mvu-classification.js')).href,
)
const {
  buildMvuForegroundPolicy,
  isPathHiddenFromForeground,
  isSubtreeHiddenFromForeground,
  isUpdateHiddenFromForeground,
  validateForegroundHidden,
} = await import(pathToFileURL(resolveDshTavernDomainModule('mvu-foreground-visibility.js')).href)
const {
  ensureSessionVariableDirectory,
  sessionVariableDirectorySection,
  projectVariableDirectorySection,
} = await import(pathToFileURL(resolveDshTavernDomainModule('session-variable-directory.js')).href)
const { readVariables } = await import(pathToFileURL(resolveDshTavernDomainModule('read-variables.js')).href)
const {
  lastRoundVariableChanges,
  lastRoundVariableValues,
} = await import(pathToFileURL(resolveDshTavernDomainModule('foreground-variable-changes.js')).href)
const { extractCardMvuVisibility, maskMvuStatDataForDisplay } = await import(
  pathToFileURL(resolveDshTavernDomainModule('mvu-visibility.js')).href,
)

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

function readPointer(root, ptr) {
  const segs = String(ptr || '').replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
  let cur = root
  for (const seg of segs) {
    if (!cur || typeof cur !== 'object' || !(seg in cur)) return { exists: false, value: undefined }
    cur = cur[seg]
  }
  return { exists: true, value: cur }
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
  if (modOut?.codeDeltas && typeof modOut.codeDeltas === 'object') {
    for (const [ptr, delta] of Object.entries(modOut.codeDeltas)) {
      if (typeof delta !== 'number' || !Number.isFinite(delta) || delta === 0) continue
      const segs = ptr.replace(/^\/stat_data\//, '/').split('/').filter(Boolean)
      let cur = state
      for (const seg of segs.slice(0, -1)) cur = cur[seg]
      const last = segs.at(-1)
      cur[last] = cur[last] + delta
    }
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

  // Stage 3a: declarative derived DAG evaluated in real compiled topological order
  const compiledDag = compileMvuDerivedGraph(ctrl.derived, {
    owner: 'linwei-mvu-controller',
    name: ctrl.name,
    classification: ctrl.classification,
  })
  const deriveSet = {}
  for (const node of compiledDag.evaluators) {
    const evalCtx = {
      get: p => readPointer(state, p).value,
      has: p => readPointer(state, p).exists,
      getPrevious: p => readPointer(baseline, p).value,
      state: structuredClone(state),
      previousState: structuredClone(baseline),
      baseline: structuredClone(baseline),
      turn,
      chatId,
      branchId,
      seededRandom,
      forceBypass: false,
      explicitPaths: [],
    }
    if (typeof node.when === 'function' && !node.when(evalCtx)) continue
    const nextVal = node.compute(evalCtx)
    if (nextVal === undefined) continue
    deriveSet[node.path] = nextVal
    state = applySet(state, { [node.path]: nextVal })
  }

  return {
    state,
    codeDeltas: modOut?.codeDeltas || {},
    tickSet: tickOut?.set || {},
    deriveSet,
    signals: [...(modOut?.signals || []), ...(tickOut?.signals || [])],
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

test('好感度 modulate：单轮 [-8, +3] 限幅 + 生理期正向关怀 ×2 倍率 + 按当前阶段上限（25/55/80/100）动态封顶', () => {
  const stage1Base = makeBaseline({
    生理周期: { 周期天数: 2, 周期阶段: '生理期' },
    关系: { 好感度: 22, 阶段索引: 1, 关系阶段: '陌生合租', 阶段好感上限: 25 },
  })
  const res1 = runControllerTurn({
    baseline: stage1Base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 5 }],
    storyText: '陈言顺手泡了一杯温热的红糖姜茶递给她。',
  })
  // +5 -> single-turn clamped to +3 -> *2 = +6 -> 22 + 6 = 28 -> stage cap 25 (netGain 3 <= daily cap 5)
  assert.equal(res1.state.关系.好感度, 25)
  assert.equal(res1.state.关系.当前阶段任务.好感达标, true)
  assert.equal(res1.state.系统门控.今日好感已涨, 3)
  assert.ok(res1.signals.some(s => s.includes('×2')))
  assert.ok(res1.signals.some(s => s.includes('上限 25')))

  // Without care keywords during normal phase -> +5 single-turn clamped to +3
  const stage2Base = makeBaseline({
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 40, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const res2 = runControllerTurn({
    baseline: stage2Base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 5 }],
    storyText: '两人聊了聊最近的画稿进度。',
  })
  assert.equal(res2.state.关系.好感度, 43)
  assert.equal(res2.state.关系.当前阶段任务.好感达标, false)
  assert.equal(res2.state.系统门控.今日好感已涨, 3)
})

test('好感度单轮 [-8, +3] 与每日 +5 硬护栏：单轮限幅、负向保留、同日连续累加封顶、跨日重置与旧存档安全兜底', async () => {
  // 1) Single-turn clamp: +8 -> +3; negative -6 preserved completely (and -10 clamped to -8)
  const base = makeBaseline({
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 30, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const clampedPos = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 8 }],
    storyText: '两人在客厅认真讨论了插画分镜。',
  })
  assert.equal(clampedPos.state.关系.好感度, 33, '单轮正增量 +8 应被硬限幅为 +3')
  assert.equal(clampedPos.state.系统门控.今日好感已涨, 3)
  assert.equal(clampedPos.state.系统门控.今日好感统计日, 1)

  const preservedNeg = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: -6 }],
    storyText: '陈言敷衍冷漠地打断了她的话。',
  })
  assert.equal(preservedNeg.state.关系.好感度, 24, '负向增量 -6 应完整保留')
  assert.equal(preservedNeg.state.系统门控.今日好感已涨, 0, '扣分不消耗今日正增长额度')

  // 2) Same-day consecutive interactions: +3 (3/5) -> +3 clamped to +2 (5/5) -> +2 clamped to 0 (5/5)
  const day1Start = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '12:00' },
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 30, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const t1 = runControllerTurn({
    baseline: day1Start,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    storyText: '认真倾听她的画稿构思。',
    turn: 1,
  })
  assert.equal(t1.state.关系.好感度, 33)
  assert.equal(t1.state.系统门控.今日好感已涨, 3)
  assert.equal(t1.state.系统门控.今日好感统计日, 1)

  const t2 = runControllerTurn({
    baseline: t1.state,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    storyText: '细心记住她喜欢的茶并泡了一杯。',
    turn: 2,
  })
  assert.equal(t2.state.关系.好感度, 35, '同日第 2 轮提交 +3 应被每日 +5 护栏压到 +2')
  assert.equal(t2.state.系统门控.今日好感已涨, 5)
  assert.ok(t2.signals.some(s => s.includes('每日上限 +5')))

  const t3 = runControllerTurn({
    baseline: t2.state,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 2 }],
    storyText: '继续顺手帮她整理画具。',
    turn: 3,
  })
  assert.equal(t3.state.关系.好感度, 35, '同日已涨满 5 分后第 3 轮提交 +2 应被压到 0')
  assert.equal(t3.state.系统门控.今日好感已涨, 5)
  assert.ok(t3.signals.some(s => s.includes('每日上限 +5')))

  // 3) Cross-day via tick resets 今日好感已涨 to 0 and unlocks fresh +5 quota on Day 2 (verified on real settlement engine)
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })
  const lateDay1 = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '23:50', 时段: '夜晚' },
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 35, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
    系统门控: {
      时空注入计数: 1,
      应当注入时空: false,
      距上次时空注入轮数: 1,
      应当注入日程: false,
      应当注入地点: false,
      今日好感已涨: 5,
      今日好感统计日: 1,
    },
  })
  const crossDayRes = await mod.resumeVariables({
    operationId: 'op-cross-day-reset',
    chatId: 'c-quota',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-quota',
    turn: 4,
    messageId: 4,
    swipeId: 0,
    storyText: '道晚安后各自休息，迎来第二天。',
    currentVariables: { stat_data: lateDay1 },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 30 },
        { op: 'delta', path: '/stat_data/关系/好感度', value: 2 },
      ],
    },
  })
  assert.equal(crossDayRes.receipt.status, 'updated')
  assert.equal(crossDayRes.variables.stat_data.时空.累计天数, 2)
  assert.equal(crossDayRes.variables.stat_data.关系.好感度, 35, '跨日当轮仍受第 1 天剩余额度 0 约束')
  assert.equal(crossDayRes.variables.stat_data.系统门控.今日好感已涨, 0, '跨日后今日好感已涨自动清零')
  assert.equal(crossDayRes.variables.stat_data.系统门控.今日好感统计日, 2)

  // Next turn on Day 2: +3 works normally and updates 今日好感已涨 = 3
  const day2Res = await mod.resumeVariables({
    operationId: 'op-day2-gain',
    chatId: 'c-quota',
    branchId: 'main',
    basedOnRevision: 2,
    sessionId: 's-quota',
    turn: 5,
    messageId: 5,
    swipeId: 0,
    storyText: '次日清晨认真帮她一起核对商稿细节。',
    currentVariables: crossDayRes.variables,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    },
  })
  assert.equal(day2Res.receipt.status, 'updated')
  assert.equal(day2Res.variables.stat_data.关系.好感度, 38, '次日重新获得 +5 额度，+3 正常生效')
  assert.equal(day2Res.variables.stat_data.系统门控.今日好感已涨, 3)
  assert.equal(day2Res.variables.stat_data.系统门控.今日好感统计日, 2)

  // 4) Legacy save: 系统门控 exists with old 5 keys but lacks 今日好感已涨 / 今日好感统计日
  const legacyGateSave = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '12:00' },
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 30, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  delete legacyGateSave.系统门控.今日好感已涨
  delete legacyGateSave.系统门控.今日好感统计日

  const legacyTurn = runControllerTurn({
    baseline: legacyGateSave,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 8 }],
    storyText: '旧存档正常互动。',
    turn: 1,
  })
  assert.equal(legacyTurn.state.关系.好感度, 33, '旧存档仍执行单轮 [-8, +3] 限幅')
  assert.equal('今日好感已涨' in legacyTurn.state.系统门控, false, '旧存档不得写入缺失的 今日好感已涨 键')
  assert.equal('今日好感统计日' in legacyTurn.state.系统门控, false, '旧存档不得写入缺失的 今日好感统计日 键')
  assert.deepEqual(legacyTurn.codeDeltas, {})
  assert.equal('/系统门控/今日好感已涨' in legacyTurn.tickSet, false)
  assert.equal('/系统门控/今日好感统计日' in legacyTurn.tickSet, false)

  // Legacy save cross-day also must not write missing quota keys
  const legacyCross = runControllerTurn({
    baseline: { ...legacyGateSave, 时空: { ...legacyGateSave.时空, 当前时间: '23:50' } },
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 30 }],
    turn: 2,
  })
  assert.equal(legacyCross.state.时空.累计天数, 2)
  assert.equal('今日好感已涨' in legacyCross.state.系统门控, false)
  assert.equal('今日好感统计日' in legacyCross.state.系统门控, false)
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

test('世界书拆分校验：6 条纯中文 [mvu_update]、9 条纯中文门控条目、2 条极简插值条目与 6 条只读 [mvu_code]', () => {
  const card = buildMvuCard()
  const entries = card.data.character_book.entries
  const updateList = entries.filter(e => e.comment.includes('[mvu_update]'))
  const codeList = entries.filter(e => e.comment.includes('[mvu_code]'))

  assert.equal(entries.length, 24)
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

  assert.equal(codeList.length, 6)
  assert.deepEqual(
    codeList.map(e => e.comment),
    [
      '01_[mvu_code] 声明式派生变量依赖图 (DAG)',
      '02_[mvu_code] 时空推进与每日作息',
      '03_[mvu_code] 好感动态封顶与阶段晋升',
      '04_[mvu_code] 世界书动态开关门控',
      '05_[mvu_code] 随身手机模块',
      '06_[mvu_code] 约定提醒模块',
    ],
  )

  const dagEntry = codeList[0]
  for (const [derivedPath, def] of Object.entries(LINWEI_MVU_DERIVED)) {
    assert.ok(dagEntry.content.includes(derivedPath), `DAG [mvu_code] 应列出派生节点 ${derivedPath}`)
    assert.ok(dagEntry.content.includes(def.description), `DAG [mvu_code] 应包含中文说明 ${derivedPath}`)
  }

  const rawSource = readFileSync(new URL('../mvu-plugin/controller.mjs', import.meta.url), 'utf8')
  for (const fnName of [
    'advanceTimeAndDay',
    'advanceCycleAndDailyState',
    'modulateAffectionProposal',
    'evaluateStagePromotion',
    'resolveLinweiWorldbookGate',
  ]) {
    assert.ok(rawSource.includes(`export function ${fnName}`), `${fnName} exists in controller.mjs`)
    assert.ok(
      codeList.some(e => e.content.includes(`function ${fnName}`)),
      `${fnName} real source is embedded in [mvu_code]`,
    )
  }

  // Ensure classification declaration separates non-derived codeOnly (7) + derived DAG (16) + coManaged (5)
  const extCls = card.data.extensions.dsh_tavern.mvuClassification
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 7)
  assert.equal(Object.keys(LINWEI_MVU_DERIVED).length, 16)
  assert.equal(LINWEI_MVU_CLASSIFICATION.coManaged.length, 5)
  const affectionRuleEntry = updateList.find(e => e.comment === '02_[mvu_update] 关系与心境')
  assert.ok(affectionRuleEntry.content.includes('默认 0 分制'))
  assert.ok(affectionRuleEntry.content.includes('-8 ~ +3'))
  const affectionCodeEntry = codeList.find(e => e.comment === '03_[mvu_code] 好感动态封顶与阶段晋升')
  assert.ok(affectionCodeEntry.content.includes('DAILY_AFFECTION_GAIN_CAP'))
  assert.ok(affectionCodeEntry.content.includes('今日好感已涨'))
  const gateCodeEntry = codeList.find(e => e.comment === '04_[mvu_code] 世界书动态开关门控')
  assert.ok(gateCodeEntry.content.includes('foregroundHidden'))
  assert.ok(gateCodeEntry.content.includes('hideAllUpdatesFromForeground: true'))
  for (const hiddenPath of LINWEI_MVU_FOREGROUND_HIDDEN) {
    assert.ok(gateCodeEntry.content.includes(hiddenPath), `04_[mvu_code] 应清晰列出前台隐藏路径 ${hiddenPath}`)
  }
  for (const p of LINWEI_MVU_CLASSIFICATION.codeOnly) {
    assert.deepEqual(extCls[p], { llm: false, code: true })
  }
  for (const p of Object.keys(LINWEI_MVU_DERIVED)) {
    assert.deepEqual(extCls[p], { llm: false, code: true, kind: 'derived' })
  }
  for (const p of LINWEI_MVU_CLASSIFICATION.coManaged) {
    assert.deepEqual(extCls[p], { llm: true, code: true })
  }
  // Ensure [mvu_code] doc comment extraction stays scoped to each function (no cross-function leak)
  for (const entry of codeList) {
    assert.ok(entry.content.length < 15000, `${entry.comment} should stay compact (got ${entry.content.length})`)
  }
  assert.equal(mvuUpdateEntries.length, 6)
  assert.equal(buildMvuCodeEntries().length, 6)
  const phoneCodeEntry = codeList.find(e => e.comment === '05_[mvu_code] 随身手机模块')
  assert.ok(phoneCodeEntry.content.includes('applyLinweiWechatTool'))
  assert.ok(phoneCodeEntry.content.includes('applyLinweiMomentTool'))
  assert.ok(phoneCodeEntry.content.includes('buildPhoneTurnReminder'))
  const apptCodeEntry = codeList.find(e => e.comment === '06_[mvu_code] 约定提醒模块')
  assert.ok(apptCodeEntry.content.includes('applyAppointmentTool'))
  assert.ok(apptCodeEntry.content.includes('buildAppointmentTurnReminder'))
  assert.ok(apptCodeEntry.content.includes('buildAppointmentSettlementSection'))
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

function makeMockSettlementRuntime(appliedLog = []) {
  return {
    async settleMvuUpdate({ baselineVariables, command, validate }) {
      const match = /<JSONPatch>([\s\S]*?)<\/JSONPatch>/.exec(command)
      const ops = match ? JSON.parse(match[1]) : []
      appliedLog.push(ops)
      const after = structuredClone(baselineVariables)
      for (const op of ops) {
        const segs = String(op.path)
          .replace(/^\/stat_data/, '')
          .split('/')
          .filter(Boolean)
          .map(s => s.replace(/~1/g, '/').replace(/~0/g, '~'))
        let parent = after.stat_data
        for (const key of segs.slice(0, -1)) {
          if (!parent[key] || typeof parent[key] !== 'object') parent[key] = {}
          parent = parent[key]
        }
        const last = segs.at(-1)
        if (op.op === 'delta') {
          parent[last] = Number(((parent[last] || 0) + op.value).toPrecision(12))
        } else if (op.op === 'remove') {
          delete parent[last]
        } else {
          parent[last] = structuredClone(op.value)
        }
      }
      const validation = validate({ before: baselineVariables, after })
      return {
        variables: after,
        validation,
        rejected: validation.failures.length > 0,
        diagnostics: [],
        effect: { changes: [] },
      }
    },
  }
}

function makeEngineController() {
  const ctrl = createLinweiMvuController()
  const derivedGraph = compileMvuDerivedGraph(ctrl.derived, {
    owner: 'linwei-mvu-controller',
    name: ctrl.name,
    classification: ctrl.classification,
  })
  const classification = mergeDerivedAutoClassification(ctrl.classification, derivedGraph)
  return {
    owner: 'linwei-mvu-controller',
    ...ctrl,
    classification,
    derivedGraph,
  }
}

test('真实引擎 mvu-derived-graph.js：零循环依赖、拓扑顺序严格正确、derived 目标自动归入 codeOnly 且省略手写 derive()', () => {
  const ctrl = createLinweiMvuController()
  assert.equal(ctrl.derive, undefined, '全部纯派生变量已迁入声明式 derived DAG，不再需要手写 derive()')
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 7)
  for (const p of Object.keys(LINWEI_MVU_DERIVED)) {
    assert.equal(
      LINWEI_MVU_CLASSIFICATION.codeOnly.includes(p),
      false,
      `derived 目标路径 ${p} 不应在 classification.codeOnly 中重复声明`,
    )
  }

  const engineCtrl = makeEngineController()
  const graph = buildMvuDependencyGraph([engineCtrl], { classification: engineCtrl.classification })
  assert.equal(graph.order.length, 16)
  assert.equal(graph.controllers.length, 1)
  assert.equal(graph.controllers[0].derivedCount, 16)
  assert.equal(graph.controllers[0].hasDerive, false)

  // Verify topological invariants across all multi-hop chains
  const idx = p => graph.order.indexOf(p)
  assert.ok(idx('/生理周期/周期天数') < idx('/生理周期/周期阶段'))
  assert.ok(idx('/生理周期/周期阶段') < idx('/生理周期/体感状态'))
  assert.ok(idx('/生理周期/周期天数') < idx('/生理周期/体感状态'))
  assert.ok(idx('/日程/林微在场状态') < idx('/时空/是否同处一室'))
  assert.ok(idx('/日程/林微在场状态') < idx('/日程/林微当前去向'))
  assert.ok(idx('/生理周期/周期阶段') < idx('/日程/林微当前去向'))
  assert.ok(idx('/关系/阶段好感上限') < idx('/关系/当前阶段任务/好感达标'))
  assert.ok(idx('/时空/时段') < idx('/系统门控/应当注入时空'))
  assert.ok(idx('/日程/林微在场状态') < idx('/系统门控/应当注入时空'))
  assert.ok(idx('/系统门控/应当注入时空') < idx('/系统门控/时空注入计数'))
  assert.ok(idx('/系统门控/应当注入时空') < idx('/系统门控/距上次时空注入轮数'))
  assert.ok(idx('/生理周期/周期天数') < idx('/系统门控/应当注入日程'))

  // Verify auto-classification puts all 16 derived paths into codeOnly without clobbering coManaged
  for (const p of Object.keys(LINWEI_MVU_DERIVED)) {
    assert.equal(isCodeOwnedPath(engineCtrl.classification, p), true, `${p} 自动归类为 codeOnly`)
  }
  for (const p of LINWEI_MVU_CLASSIFICATION.coManaged) {
    assert.equal(isCoManagedPath(engineCtrl.classification, p), true, `${p} 保持 coManaged`)
  }
})

test('真实引擎 mvu-background-settlement.js：正常游玩 tick + derived DAG 联动正确', async () => {
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })

  const base = makeBaseline({
    时空: { 累计天数: 2, 星期: '周二', 当前时间: '23:50', 时段: '夜晚', 主角位置: '客厅沙发', 林微位置: '林微卧室' },
    生理周期: { 周期天数: 28, 周期阶段: '经前敏感', 体感状态: '情绪略微脆弱，更需要温柔倾听' },
    关系: { 好感度: 20, 阶段索引: 1, 关系阶段: '陌生合租', 阶段好感上限: 25 },
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
  })

  const res = await mod.resumeVariables({
    operationId: 'op-normal-dag',
    chatId: 'c1',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's1',
    turn: 5,
    messageId: 5,
    swipeId: 0,
    storyText: '陈言递上一杯热茶，两人聊完已过午夜。',
    currentVariables: { stat_data: base },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 25 },
        { op: 'delta', path: '/stat_data/关系/好感度', value: 4 },
      ],
    },
  })

  assert.equal(res.receipt.status, 'updated')
  assert.equal(res.variables.stat_data.时空.累计天数, 3)
  assert.equal(res.variables.stat_data.时空.当前时间, '00:15')
  assert.equal(res.variables.stat_data.时空.星期, '周三')
  assert.equal(res.variables.stat_data.时空.时段, '深夜')
  assert.equal(res.variables.stat_data.生理周期.周期天数, 1)
  assert.equal(res.variables.stat_data.生理周期.周期阶段, '生理期')
  assert.match(res.variables.stat_data.生理周期.体感状态, /怕冷/)
  assert.equal(res.variables.stat_data.关系.好感度, 25, '经前敏感贴心关怀 ×2 后按阶段1上限25动态封顶')
  assert.equal(res.variables.stat_data.关系.当前阶段任务.好感达标, true)
  assert.equal(res.variables.stat_data.系统门控.应当注入时空, true)
  assert.equal(res.variables.stat_data.系统门控.时空注入计数, 2)
  assert.equal(res.variables.stat_data.系统门控.距上次时空注入轮数, 0)
  assert.equal(res.variables.stat_data.系统门控.应当注入日程, true)
  assert.ok(res.receipt.derivedGraphEval, 'receipt 应包含 derivedGraphEval 摘要')
  assert.equal(res.receipt.derivedGraphEval.order.length, 16)
  assert.deepEqual(res.receipt.derivedGraphEval.skippedGuardPaths, [])
})

test('真实引擎 /force 跳过 tick 仅改累计天数=4、阶段索引=3、好感度=65：DAG 按拓扑顺序全链路联动并点亮世界书门控', async () => {
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })

  const base = makeBaseline({
    系统门控: { 时空注入计数: 1, 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入日程: false, 应当注入地点: false },
  })

  const res = await mod.resumeVariables({
    operationId: 'op-force-cascade',
    chatId: 'c1',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's1',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '调试跳转到第4天、阶段3、好感65。',
    currentVariables: { stat_data: base },
    mvuControllers: [engineCtrl],
    debugDirective: { instruction: '累计天数=4 阶段索引=3 好感度=65', mode: 'force', forceBypass: true },
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
        { op: 'replace', path: '/stat_data/关系/阶段索引', value: 3 },
        { op: 'replace', path: '/stat_data/关系/好感度', value: 65 },
      ],
    },
  })

  const s = res.variables.stat_data
  assert.equal(s.时空.累计天数, 4)
  assert.equal(s.时空.星期, '周四')
  assert.equal(s.生理周期.周期天数, 2, '第1天=27 -> 第4天应由 DAG 自动联动为周期第2天')
  assert.equal(s.生理周期.周期阶段, '生理期')
  assert.match(s.生理周期.体感状态, /怕冷/)
  assert.equal(s.关系.关系阶段, '心照不宣')
  assert.equal(s.关系.阶段好感上限, 80)
  assert.equal(s.关系.当前阶段任务.好感达标, false)
  assert.equal(s.系统门控.应当注入时空, true)
  assert.equal(s.系统门控.时空注入计数, 2)
  assert.equal(s.系统门控.距上次时空注入轮数, 0)
  assert.equal(s.系统门控.应当注入日程, true)
  assert.equal(s.系统门控.应当注入地点, true)
  assert.equal(res.receipt.derivedGraphEval.order.length, 16)
  assert.deepEqual(res.receipt.derivedGraphEval.skippedGuardPaths, [])

  const fgGate = resolveLinweiWorldbookGate({ stage: 'foreground', statData: s })
  assert.equal(fgGate['[生理] 生理期体感'], true, 'registerWorldbookGate 应点亮生理期体感')
  assert.equal(fgGate['[生理] 经前敏感体感'], false)
  assert.equal(fgGate['[阶段3] 心照不宣边界'], true, 'registerWorldbookGate 应点亮阶段3边界')
  assert.equal(fgGate['[阶段1] 陌生合租边界'], false)
  assert.equal(fgGate['[地点] 街角咖啡馆'], true)
  assert.equal(fgGate['[地点] 晚风游乐场'], true)
})

test('真实引擎 /force 唯一权威推导：仅解锁基础变量，直改 derived 路径被剥离并由 DAG 权威值覆盖', async () => {
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })

  // Case 1: /force 尝试直改 derived 路径 /生理周期/周期天数=15 与 /关系/阶段好感上限=99 -> 被剥离并保持 DAG 权威值
  const base = makeBaseline()
  const directDerivedAttempt = await mod.resumeVariables({
    operationId: 'op-force-derived-blocked',
    chatId: 'c1',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's1',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '尝试直接覆写派生变量周期天数=15、阶段好感上限=99。',
    currentVariables: { stat_data: base },
    mvuControllers: [engineCtrl],
    debugDirective: { instruction: '周期天数=15 阶段好感上限=99', mode: 'force', forceBypass: true },
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/生理周期/周期天数', value: 15 },
        { op: 'replace', path: '/stat_data/关系/阶段好感上限', value: 99 },
      ],
    },
  })
  assert.equal(directDerivedAttempt.variables.stat_data.生理周期.周期天数, 27, 'derived 路径不可直改，始终由累计天数=1推导为27')
  assert.equal(directDerivedAttempt.variables.stat_data.生理周期.周期阶段, '经前敏感')
  assert.equal(directDerivedAttempt.variables.stat_data.关系.阶段好感上限, 25, '阶段好感上限不可直改，始终由阶段索引=1推导为25')

  // Case 2: /force 同时改基础变量 累计天数=4 且尝试直改 derived 周期天数=15 -> 剥离派生写入，按 累计天数=4 级联推导出 周期天数=2（生理期）
  const mixedForce = await mod.resumeVariables({
    operationId: 'op-force-base-and-derived',
    chatId: 'c1',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's1',
    turn: 3,
    messageId: 3,
    swipeId: 0,
    storyText: '跳到第4天并同时尝试直改周期天数=15。',
    currentVariables: { stat_data: base },
    mvuControllers: [engineCtrl],
    debugDirective: { instruction: '累计天数=4 且 周期天数=15', mode: 'force', forceBypass: true },
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
        { op: 'replace', path: '/stat_data/生理周期/周期天数', value: 15 },
      ],
    },
  })
  assert.equal(mixedForce.variables.stat_data.时空.累计天数, 4)
  assert.equal(mixedForce.variables.stat_data.时空.星期, '周四')
  assert.equal(mixedForce.variables.stat_data.生理周期.周期天数, 2, 'DAG 为唯一权威来源：直改周期天数=15 被剥离，由累计天数=4 推导出 2')
  assert.equal(mixedForce.variables.stat_data.生理周期.周期阶段, '生理期')
  assert.match(mixedForce.variables.stat_data.生理周期.体感状态, /怕冷/)
  const gate2 = resolveLinweiWorldbookGate({ stage: 'foreground', statData: mixedForce.variables.stat_data })
  assert.equal(gate2['[生理] 生理期体感'], true)
  assert.equal(gate2['[生理] 经前敏感体感'], false)

  // Case 3: Legacy chat without 系统门控 under /force skips all 5 /系统门控/* nodes cleanly via when() guard
  const legacyBase = makeBaseline()
  delete legacyBase.系统门控
  const legacyForce = await mod.resumeVariables({
    operationId: 'op-force-legacy',
    chatId: 'c1',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's1',
    turn: 4,
    messageId: 4,
    swipeId: 0,
    storyText: '旧局强制跳到第4天。',
    currentVariables: { stat_data: legacyBase },
    mvuControllers: [engineCtrl],
    debugDirective: { instruction: '累计天数=4', mode: 'force', forceBypass: true },
    submission: {
      operations: [{ op: 'replace', path: '/stat_data/时空/累计天数', value: 4 }],
    },
  })
  assert.equal(legacyForce.variables.stat_data.生理周期.周期天数, 2)
  assert.equal(legacyForce.variables.stat_data.生理周期.周期阶段, '生理期')
  assert.equal('系统门控' in legacyForce.variables.stat_data, false)
  assert.equal(legacyForce.receipt.derivedGraphEval.skippedGuardPaths.length, 5)
  for (const p of [
    '/系统门控/应当注入时空',
    '/系统门控/时空注入计数',
    '/系统门控/距上次时空注入轮数',
    '/系统门控/应当注入日程',
    '/系统门控/应当注入地点',
  ]) {
    assert.ok(legacyForce.receipt.derivedGraphEval.skippedGuardPaths.includes(p))
  }
})

test('真实引擎最终极简前台隔离（hideAllUpdatesFromForeground + codeOnly/derived 默认隐身 + 2 条 foregroundHidden + /force 隐藏 unlisted）：目录仅 8 生活资料、diff 回灌为 0 且不影响状态栏与后台结算', async () => {
  // 1) 插件注册项校验：hideAllUpdatesFromForeground: true，foregroundHidden 仅保留 2 条非 codeOnly 路径
  let registeredCtrl = null
  let registeredGate = null
  linweiPlugin.apply({
    tavern: {
      registerMvuController(spec) {
        registeredCtrl = spec
      },
      registerWorldbookGate(fn) {
        registeredGate = fn
      },
    },
  })
  assert.ok(registeredCtrl, 'apply() 应注册 MVU 控制器')
  assert.equal(registeredGate, resolveLinweiWorldbookGate)
  assert.equal(registeredCtrl.hideAllUpdatesFromForeground, true)
  assert.deepEqual(registeredCtrl.foregroundHidden, [
    '/时空/本轮经过分钟',
    '/关系/当前阶段任务',
  ])
  for (const redundant of ['/生理周期', '/系统门控', '/关系/阶段索引', '/关系/阶段好感上限']) {
    assert.equal(
      registeredCtrl.foregroundHidden.includes(redundant),
      false,
      `已由 codeOnly/derived/unlisted 自动隐身的路径 ${redundant} 不应在 foregroundHidden 中重复声明`,
    )
  }
  const checkedHidden = validateForegroundHidden(registeredCtrl.foregroundHidden)
  assert.equal(checkedHidden.errors.length, 0, 'foregroundHidden 路径列表应全部通过校验')

  const card = buildMvuCard()
  const cardVisibility = extractCardMvuVisibility(card)
  const engineCtrl = makeEngineController()
  const policy = buildMvuForegroundPolicy({
    controllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
  })
  assert.ok(policy, '应成功构建林微卡前台可见性策略')
  assert.equal(policy.hideAllUpdates, true)

  // 全部 7 个 codeOnly 基础变量与 16 个 derived 派生节点均应默认对前台隐身
  const statData = makeBaseline()
  for (const hiddenAutoPath of [...LINWEI_MVU_CLASSIFICATION.codeOnly, ...Object.keys(LINWEI_MVU_DERIVED)]) {
    assert.equal(isPathHiddenFromForeground(policy, hiddenAutoPath, statData), true, `${hiddenAutoPath} 应默认对前台隐身`)
  }

  // 2) <variable_directory>（新开局冻结 & 旧存档投影）：精确仅保留 8 个纯生活资料叶字段 + 对应容器
  const makeSession = id => {
    const events = []
    return {
      id,
      get events() {
        return events
      },
      surface: { nodes: [] },
      append(type, data) {
        const ev = { seq: events.length + 1, type, data }
        events.push(ev)
        return ev
      },
    }
  }
  const chat = {
    id: 'chat-linwei-fg',
    sessionId: 's-linwei-fg',
    mode: 'story',
    _storageRevision: 1,
    mvu: { enabled: true },
    messages: [{ role: 'assistant', turn: 1, swipeId: 0, variables: [{ stat_data: statData }] }],
  }

  const expectedEightLifestylePaths = [
    '/时空/主角位置',
    '/时空/林微位置',
    '/日程/陪伴延后说明',
    '/关系/好感度',
    '/关系/林微心境',
    '/记忆与扩展/关键记忆',
    '/记忆与扩展/预留扩展/当前衣着简述',
    '/记忆与扩展/预留扩展/待办约定',
  ]
  const expectedDirPaths = [
    '/时空',
    '/时空/主角位置',
    '/时空/林微位置',
    '/日程',
    '/日程/陪伴延后说明',
    '/关系',
    '/关系/好感度',
    '/关系/林微心境',
    '/记忆与扩展',
    '/记忆与扩展/关键记忆',
    '/记忆与扩展/预留扩展',
    '/记忆与扩展/预留扩展/当前衣着简述',
    '/记忆与扩展/预留扩展/待办约定',
  ]

  const freshSession = makeSession('s-linwei-fg-fresh')
  const frozenEvent = ensureSessionVariableDirectory(freshSession, chat, policy)
  assert.ok(frozenEvent)
  const freshDir = sessionVariableDirectorySection(freshSession)
  assert.ok(freshDir)
  const extractDirPaths = text => [...text.matchAll(/"path":\s*"([^"]+)"/g)].map(m => m[1])
  assert.deepEqual(
    extractDirPaths(freshDir.text),
    expectedDirPaths,
    '<variable_directory> 应精确仅包含 8 个纯生活资料叶字段及其容器',
  )

  // 旧存档已冻结全量目录时，projectVariableDirectorySection 也必须剥离全部 codeOnly/derived/foregroundHidden 路径
  const legacySession = makeSession('s-linwei-fg-legacy')
  ensureSessionVariableDirectory(legacySession, chat, null)
  const legacyRaw = sessionVariableDirectorySection(legacySession)
  assert.ok(legacyRaw.text.includes('生理周期'), '无 policy 冻结的旧目录原本包含生理周期')
  const projected = projectVariableDirectorySection(legacyRaw, chat, policy)
  assert.ok(projected)
  assert.deepEqual(
    extractDirPaths(projected.text),
    expectedDirPaths,
    '旧存档目录投影后也必须精确仅保留 8 个纯生活资料叶字段及其容器',
  )

  // 3) tavern_read_variables：8 个生活资料字段全部可读；所有 codeOnly / derived / foregroundHidden 路径全部拒绝读取
  const rootList = readVariables(chat, { action: 'list' }, { foregroundPolicy: policy })
  assert.deepEqual(rootList.entries.map(e => e.path), ['/时空', '/日程', '/关系', '/记忆与扩展'])
  assert.equal(isSubtreeHiddenFromForeground(policy, '/生理周期', statData.生理周期, statData), true, '全派生子树 /生理周期 应自动整棵隐藏')
  assert.equal(isSubtreeHiddenFromForeground(policy, '/系统门控', statData.系统门控, statData), true, '/系统门控 应整棵隐藏')

  for (const visiblePath of expectedEightLifestylePaths) {
    const res = readVariables(chat, { action: 'read', path: visiblePath }, { foregroundPolicy: policy })
    assert.equal(res.found, true, `tavern_read_variables 应可正常查阅生活资料 ${visiblePath}`)
  }

  for (const query of ['生理', '门控', '累计天数', '当前时间', '作息概要', '经过分钟', '关系阶段', '阶段索引', '好感上限', '阶段任务', '破冰', '安抚', '告白']) {
    const res = readVariables(chat, { action: 'search', query }, { foregroundPolicy: policy })
    assert.deepEqual(res.entries, [], `search("${query}") 不应命中任何隐藏、codeOnly 或 derived 路径`)
  }
  const hiddenReadTargets = [
    '/生理周期',
    '/生理周期/周期天数',
    '/生理周期/周期阶段',
    '/生理周期/体感状态',
    '/系统门控',
    '/系统门控/应当注入时空',
    '/系统门控/今日好感已涨',
    '/系统门控/今日好感统计日',
    '/时空/累计天数',
    '/时空/当前时间',
    '/时空/本轮经过分钟',
    '/时空/星期',
    '/时空/时段',
    '/时空/是否同处一室',
    '/日程/今日作息概要',
    '/日程/林微当前去向',
    '/日程/林微在场状态',
    '/关系/关系阶段',
    '/关系/阶段索引',
    '/关系/阶段好感上限',
    '/关系/当前阶段任务',
    '/关系/当前阶段任务/好感达标',
    '/关系/当前阶段任务/破冰谈心',
    '/关系/当前阶段任务/咖啡馆偶遇或约会',
    '/关系/当前阶段任务/真诚安抚烦恼',
    '/关系/当前阶段任务/正式告白回应',
  ]
  for (const hiddenPath of hiddenReadTargets) {
    const res = readVariables(chat, { action: 'read', path: hiddenPath }, { foregroundPolicy: policy })
    assert.equal(res.found, false, `tavern_read_variables read ${hiddenPath} 必须拒绝读取`)
    assert.equal(Object.hasOwn(res, 'value'), false)
  }

  assert.deepEqual(
    readVariables(chat, { action: 'read', path: '/时空' }, { foregroundPolicy: policy }).entries.map(e => e.path),
    ['/时空/主角位置', '/时空/林微位置'],
  )
  assert.deepEqual(
    readVariables(chat, { action: 'read', path: '/日程' }, { foregroundPolicy: policy }).entries.map(e => e.path),
    ['/日程/陪伴延后说明'],
  )
  assert.deepEqual(
    readVariables(chat, { action: 'read', path: '/关系' }, { foregroundPolicy: policy }).entries.map(e => e.path),
    ['/关系/好感度', '/关系/林微心境'],
  )

  // 4) 前台变量变更 diff 回灌彻底关闭（0 Token）：即便生活资料与好感度变化也不再回灌 diff
  const beforeStat = makeBaseline()
  const afterMixed = makeBaseline({
    时空: { 当前时间: '12:15', 本轮经过分钟: 15, 主角位置: '客厅沙发', 林微位置: '客厅沙发' },
    日程: { 陪伴延后说明: '推迟去咖啡馆，先喝完热茶' },
    生理周期: { 周期天数: 28, 周期阶段: '经前敏感', 体感状态: '情绪略微脆弱，更需要温柔倾听' },
    关系: {
      好感度: 17,
      林微心境: '放松温和',
      阶段好感上限: 55,
      当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
    记忆与扩展: { 关键记忆: ['初见合租：第1天12:00在客厅画架旁初次对作息', '客厅泡热茶聊画稿'] },
    系统门控: { 距上次时空注入轮数: 1, 今日好感已涨: 2 },
  })
  const mixedChat = {
    mode: 'story',
    mvu: { enabled: true },
    messages: [
      { role: 'assistant', swipeId: 0, variables: [{ stat_data: beforeStat }] },
      { role: 'user', text: '聊了会儿天' },
      { role: 'assistant', swipeId: 0, variables: [{ stat_data: afterMixed }] },
    ],
  }
  assert.equal(isUpdateHiddenFromForeground(policy, '/关系/好感度', afterMixed), true)
  assert.equal(lastRoundVariableChanges(mixedChat, policy), null, 'hideAllUpdatesFromForeground: true 时前台变量变更 diff 回灌必须为 0')
  assert.deepEqual(lastRoundVariableValues(mixedChat, policy), [])

  // 5) /force 下 /系统门控 下的 unlisted 计数器也保持隐身（既不出现在后台 /force 快照中，也不允许直写）
  const forceFrame = createMvuBackgroundTaskFrame({
    operationId: 'op-force-unlisted-frame',
    chatId: 'c-force-unlisted',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-force-unlisted',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '调试修改累计天数与好感度。',
    currentVariables: { stat_data: makeBaseline() },
    mvuControllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
    debugDirective: { instruction: '累计天数=4', mode: 'force', forceBypass: true },
  })
  const forceReq = projectMvuBackgroundRequest(forceFrame)
  const forcePromptText = JSON.stringify(forceReq)
  assert.equal(forcePromptText.includes('系统门控'), false, '/force 后台提示词快照不应暴露 unlisted 的 /系统门控')
  assert.equal(forcePromptText.includes('今日好感已涨'), false, '/force 后台提示词快照不应暴露 unlisted 计数器 今日好感已涨')
  assert.equal(forcePromptText.includes('今日好感统计日'), false, '/force 后台提示词快照不应暴露 unlisted 计数器 今日好感统计日')
  assert.equal(forcePromptText.includes('累计天数'), true, '/force 后台提示词应正常解锁非 unlisted 的 codeOnly 基础变量 累计天数')

  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })
  const forceUnlistedWrite = await mod.resumeVariables({
    operationId: 'op-force-unlisted-blocked',
    chatId: 'c-force-unlisted',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-force-unlisted',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '调试改累计天数=4，同时尝试改 unlisted 计数器。',
    currentVariables: { stat_data: makeBaseline() },
    mvuControllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
    debugDirective: { instruction: '累计天数=4', mode: 'force', forceBypass: true },
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
        { op: 'replace', path: '/stat_data/系统门控/今日好感已涨', value: 99 },
        { op: 'replace', path: '/stat_data/系统门控/今日好感统计日', value: 99 },
      ],
    },
  })
  assert.equal(forceUnlistedWrite.variables.stat_data.时空.累计天数, 4)
  assert.equal(forceUnlistedWrite.variables.stat_data.系统门控.今日好感已涨, 0, '/force 下 unlisted 计数器 今日好感已涨 不可被后台直改')
  assert.equal(forceUnlistedWrite.variables.stat_data.系统门控.今日好感统计日, 1, '/force 下 unlisted 计数器 今日好感统计日 不可被后台直改')

  // 6) 玩家状态栏渲染（status-block.html）与正常后台结算完全不受影响
  const displayStat = maskMvuStatDataForDisplay(statData, cardVisibility)
  assert.equal('系统门控' in displayStat, false, 'mvuVisibility unlisted 仅隐藏系统门控')
  assert.equal(displayStat.生理周期.周期天数, 27, '状态栏展示视图完整保留生理周期')
  assert.equal(displayStat.生理周期.周期阶段, '经前敏感')
  assert.equal(displayStat.关系.阶段索引, 1)
  assert.equal(displayStat.关系.阶段好感上限, 25, '状态栏展示视图完整保留阶段好感上限')
  assert.equal(displayStat.关系.当前阶段任务.破冰谈心, false, '状态栏展示视图完整保留当前阶段任务')

  const statusHtml = readFileSync(new URL('../mvu/status-block.html', import.meta.url), 'utf8')
  assert.ok(statusHtml.includes('data.生理周期') && statusHtml.includes('rel.阶段好感上限') && statusHtml.includes('rel.当前阶段任务'))

  // 无 foregroundPolicy 的后台读取与结算完全不受影响
  assert.equal(readVariables(chat, { action: 'read', path: '/生理周期/周期天数' }).value, 27)
  assert.equal(readVariables(chat, { action: 'read', path: '/关系/阶段好感上限' }).value, 25)
  assert.equal(readVariables(chat, { action: 'read', path: '/关系/当前阶段任务/破冰谈心' }).value, false)

  const settled = await mod.resumeVariables({
    operationId: 'op-fg-policy-bg-check',
    chatId: 'c-bg',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-bg',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '两人聊了许多画稿和生活里的心事，彼此放松下来。',
    currentVariables: { stat_data: makeBaseline() },
    mvuControllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 20 },
        { op: 'delta', path: '/stat_data/关系/好感度', value: 2 },
        { op: 'replace', path: '/stat_data/关系/当前阶段任务/破冰谈心', value: true },
      ],
    },
  })
  assert.equal(settled.receipt.status, 'updated')
  assert.equal(settled.variables.stat_data.时空.当前时间, '12:20')
  assert.equal(settled.variables.stat_data.关系.好感度, 17)
  assert.equal(settled.variables.stat_data.关系.当前阶段任务.破冰谈心, true)
  assert.equal(settled.variables.stat_data.系统门控.今日好感已涨, 2)
})

// ==================== 随身手机模块单测 ====================

test('随身手机纯逻辑：初始朋友圈种子、phone_wechat 连发与已读回执、phone_moment post/like/comment 及洗浴/入睡护栏', () => {
  const init = createInitialPhoneState()
  assert.equal(init.messages.length, 0)
  assert.ok(init.moments.length >= 2, '开局应自带 1~2 条贴合人设的初始朋友圈')
  assert.equal(init.moments[0].author, 'linwei')

  const awakeCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '15:10', 主角位置: '公司', 林微位置: '街角咖啡馆' },
      日程: { 林微在场状态: '各自独处' },
    }),
  })
  assert.equal(awakeCtx.gameTime, '第2天 15:10')
  assert.equal(awakeCtx.online, true)
  assert.equal(awakeCtx.unavailableReason, '')

  // 玩家清醒时发微信：写入记录并返回主对话自然文本
  const sent = applyPlayerWechatMessage(init, { text: '下午画稿还顺利吗？' }, awakeCtx)
  assert.equal(sent.ok, true)
  assert.equal(sent.held, false)
  assert.equal(sent.triggerMainChat, true)
  assert.ok(sent.mainChatText.includes('下午画稿还顺利吗？'))
  assert.equal(sent.state.messages[0].status, 'unread')

  // 林微通过 phone_wechat 连发两条回复，自动附带游戏时间并把陈言未读标为已读
  const reply1 = applyLinweiWechatTool(sent.state, { text: '刚改完一版草图', emoji: '☕' }, awakeCtx)
  assert.equal(reply1.ok, true)
  assert.equal(reply1.markedReadCount, 1)
  assert.equal(reply1.state.messages[0].status, 'read')
  assert.equal(reply1.state.messages[1].gameTime, '第2天 15:10')
  assert.equal(reply1.state.messages[1].emoji, '☕')
  assert.equal(reply1.state.unreadFromLinwei, 1)

  const reply2 = applyLinweiWechatTool(reply1.state, { text: '晚上想吃番茄牛腩吗？' }, awakeCtx)
  assert.equal(reply2.ok, true)
  assert.equal(reply2.markedReadCount, 0)
  assert.equal(reply2.state.messages.length, 3)
  assert.equal(reply2.state.unreadFromLinwei, 2)

  // phone_moment：post / like / comment
  const posted = applyLinweiMomentTool(
    reply2.state,
    { action: 'post', text: '咖啡馆窗外起风了，线稿刚好收尾。', location: '街角咖啡馆' },
    awakeCtx,
  )
  assert.equal(posted.ok, true)
  assert.equal(posted.moment.location, '街角咖啡馆')
  assert.equal(posted.moment.gameTime, '第2天 15:10')

  const liked = applyLinweiMomentTool(posted.state, { action: 'like', momentId: posted.moment.id }, awakeCtx)
  assert.equal(liked.ok, true)
  assert.deepEqual(liked.moment.likes, ['林微'])
  // 幂等点赞不重复
  const likedAgain = applyLinweiMomentTool(liked.state, { action: 'like', momentId: posted.moment.id }, awakeCtx)
  assert.deepEqual(likedAgain.moment.likes, ['林微'])

  const commented = applyLinweiMomentTool(
    likedAgain.state,
    { action: 'comment', momentId: posted.moment.id, text: '回去顺路买点番茄。' },
    awakeCtx,
  )
  assert.equal(commented.ok, true)
  assert.equal(commented.moment.comments.length, 1)
  assert.equal(commented.moment.comments[0].authorName, '林微')

  // 洗浴中 / 已入睡护栏：默认拦截工具调用，不产生脏数据
  const bathCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 当前时间: '21:55', 主角位置: '客厅沙发', 林微位置: '浴室' },
      日程: { 林微在场状态: '洗浴中' },
    }),
  })
  const blockedWechat = applyLinweiWechatTool(commented.state, { text: '洗澡时偷回' }, bathCtx)
  assert.equal(blockedWechat.ok, false)
  assert.equal(blockedWechat.blocked, true)
  assert.equal(blockedWechat.state.messages.length, commented.state.messages.length)

  const sleepCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 当前时间: '23:10', 主角位置: '我的卧室', 林微位置: '林微卧室' },
      日程: { 林微在场状态: '已入睡' },
    }),
  })
  const blockedMoment = applyLinweiMomentTool(commented.state, { action: 'post', text: '梦游发圈' }, sleepCtx)
  assert.equal(blockedMoment.ok, false)
  assert.equal(blockedMoment.blocked, true)
  assert.equal(blockedMoment.state.moments.length, commented.state.moments.length)
})

test('随身手机 0 Token 扣押、点赞 Fast Path 与醒来后 turnSection 按需唤醒', () => {
  const init = createInitialPhoneState()
  const bathCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '22:00', 主角位置: '客厅沙发', 林微位置: '浴室' },
      日程: { 林微在场状态: '洗浴中' },
    }),
  })

  // 洗浴中发微信：0 Token 扣押，标 unread + heldReason，不触发主对话
  const held = applyPlayerWechatMessage(init, { text: '洗完澡记得喝杯温水' }, bathCtx)
  assert.equal(held.ok, true)
  assert.equal(held.held, true)
  assert.equal(held.heldReason, '洗浴中')
  assert.equal(held.triggerMainChat, false)
  assert.ok(held.notice.includes('正在洗澡'))
  assert.equal(held.state.messages[0].status, 'unread')

  // 洗浴中 turnSection 必须 0 Token 静默
  assert.equal(buildPhoneTurnReminder(held.state, bathCtx), '')

  // 朋友圈一键点赞 / 取消赞：0 Token Fast Path
  const targetId = held.state.moments[0].id
  const likeOn = applyPlayerMomentAction(held.state, { action: 'toggle_like', momentId: targetId }, bathCtx)
  assert.equal(likeOn.ok, true)
  assert.equal(likeOn.liked, true)
  assert.equal(likeOn.triggerMainChat, false)
  assert.ok(likeOn.moment.likes.includes('陈言'))

  const likeOff = applyPlayerMomentAction(likeOn.state, { action: 'toggle_like', momentId: targetId }, bathCtx)
  assert.equal(likeOff.ok, true)
  assert.equal(likeOff.liked, false)
  assert.equal(likeOff.triggerMainChat, false)
  assert.equal(likeOff.moment.likes.includes('陈言'), false)

  // 洗浴中发朋友圈：记录为 seenByLinwei: false，不触发主对话
  const postWhileBath = applyPlayerMomentAction(
    likeOff.state,
    { action: 'post', text: '煮了热牛奶放在茶几上', location: '客厅沙发', syncToChat: true },
    bathCtx,
  )
  assert.equal(postWhileBath.ok, true)
  assert.equal(postWhileBath.held, true)
  assert.equal(postWhileBath.triggerMainChat, false)
  assert.equal(postWhileBath.moment.seenByLinwei, false)

  // 林微洗完澡/醒来后：turnSection 精准提醒未读微信与未查看朋友圈
  const awakeCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 当前时间: '07:30', 主角位置: '开放厨房', 林微位置: '开放厨房' },
      日程: { 林微在场状态: '同处一室' },
      系统门控: { 应当注入时空: false, 应当注入日程: false },
    }),
  })
  const reminder = buildPhoneTurnReminder(postWhileBath.state, awakeCtx)
  assert.ok(reminder.includes('洗完澡记得喝杯温水'))
  assert.ok(reminder.includes('发于林微洗浴中时'))
  assert.ok(reminder.includes(postWhileBath.moment.id))

  // 林微回复微信并给陈言朋友圈点赞后，turnSection 恢复 0 Token 静默
  const afterWechat = applyLinweiWechatTool(postWhileBath.state, { text: '早安，昨晚的温水看到了' }, awakeCtx)
  const afterLike = applyLinweiMomentTool(
    afterWechat.state,
    { action: 'like', momentId: postWhileBath.moment.id },
    awakeCtx,
  )
  assert.equal(buildPhoneTurnReminder(afterLike.state, awakeCtx), '')
  assert.equal(buildPhoneTurnReminder(afterLike.state, awakeCtx, '早安，今天想吃什么？'), '', '普通非手机轮次且无未读时应 0 Token 静默')

  // [手机微信] / [手机朋友圈] 轮次：动态注入二选一分支指令（分支 A 必须真实调用工具，禁止正文复述引用块，由引擎自动就地内嵌渲染；分支 B 不回手机改为输出正文）
  const wechatModePrompt = buildPhoneTurnReminder(afterLike.state, awakeCtx, '[手机微信] 我给林微发了条微信：「晚上买点草莓？」')
  assert.ok(wechatModePrompt.includes('分支 A'))
  assert.ok(wechatModePrompt.includes('条数与长短不限'))
  assert.equal(wechatModePrompt.includes('1~3 次'), false, '不应硬性限制回复条数为 1~3 次')
  assert.ok(wechatModePrompt.includes('1~3 句简短的现场动作、神态或场景续写'))
  assert.equal(wechatModePrompt.includes('不写多余环境描写或故事剧情推进'), false, '不应再死板禁止场景衔接描写')
  assert.ok(wechatModePrompt.includes('严禁在正文里手写复述'))
  assert.ok(wechatModePrompt.includes('自动把你通过 `phone_wechat` 发出的每一条微信消息与拍立得照片'))
  assert.equal(wechatModePrompt.includes('Markdown 引用块'), false, '不应再要求模型手写 Markdown 引用块复述微信')
  assert.equal(wechatModePrompt.includes('> **林微**（微信）'), false, '不应再包含 > **林微**（微信）正文复述示例')
  assert.equal(wechatModePrompt.includes('📱 林微回复了微信。'), false, '不应再要求输出机械的「📱 林微回复了微信。」占位')
  assert.ok(wechatModePrompt.includes('分支 B'))
  assert.ok(wechatModePrompt.includes('不调用 phone_wechat'))

  // 长回复（>500 字、<=800 字）不应被截断
  const longText = '今天画稿改了好多遍，终于把窗边光线调顺了。'.repeat(30) // 630 字
  const longReply = applyLinweiWechatTool(afterLike.state, { text: longText }, awakeCtx)
  assert.equal(longReply.ok, true)
  assert.equal(longReply.message.text.length, longText.length)

  const momentModePrompt = buildPhoneTurnReminder(afterLike.state, awakeCtx, '[手机朋友圈] 我发了条新朋友圈：「楼下花开了」')
  assert.ok(momentModePrompt.includes('分支 A'))
  assert.ok(momentModePrompt.includes('phone_moment'))
  assert.ok(momentModePrompt.includes('1~3 句简短的现场动作、神态或场景续写'))
  assert.ok(momentModePrompt.includes('严禁在正文里手写复述'))
  assert.equal(momentModePrompt.includes('> **林微**（朋友圈）'), false, '不应再包含 > **林微**（朋友圈）正文复述示例')
  assert.equal(momentModePrompt.includes('不写多余环境描写或故事剧情推进'), false, '不应再死板禁止场景衔接描写')
  assert.equal(momentModePrompt.includes('Markdown 引用块'), false, '朋友圈提示不应再要求手写 Markdown 引用块')
  assert.equal(momentModePrompt.includes('📱 林微互动了朋友圈。'), false, '不应再要求输出机械的「📱 林微互动了朋友圈。」占位')
  assert.ok(momentModePrompt.includes('分支 B'))
})

test('随身手机宿主集成：registerTool / handle / saveTurnData 时间线回退快照恢复 / publishState 实时推送', async () => {
  const registeredTools = new Map()
  const registeredHandles = new Map()
  const turnSections = []
  const listeners = new Map()
  const settledListeners = []
  const timelineListeners = []
  const published = []

  // 模拟宿主按轮快照库（带 textVersion / timeline 切换）
  let currentTurn = 1
  let generating = false
  const turnKeys = new Map([[1, 'v1']])
  const turnVars = new Map([
    [
      1,
      {
        stat_data: makeBaseline({
          时空: { 累计天数: 1, 当前时间: '14:00', 主角位置: '公司', 林微位置: '街角咖啡馆' },
          日程: { 林微在场状态: '各自独处' },
        }),
      },
    ],
  ])
  const turnDataStore = new Map() // `${turn}:${key}` -> data
  let gameDataStore = null

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(spec) {
      registeredTools.set(spec.name, spec)
    },
    turnSection(spec) {
      turnSections.push(spec)
    },
    handle(name, fn) {
      registeredHandles.set(name, fn)
    },
    on(event, fn) {
      listeners.set(event, fn)
    },
    onTurnSettled(fn) {
      settledListeners.push(fn)
    },
    onTimelineChanged(fn) {
      timelineListeners.push(fn)
    },
    onGameRemoved() {},
    async getTurnState() {
      return { turn: currentTurn, textVersion: turnKeys.get(currentTurn) || null, generating, settling: false }
    },
    async getTurn({ turn }) {
      const vars = turnVars.get(turn)
      return vars ? { turn, textVersion: turnKeys.get(turn), variables: vars } : null
    },
    async saveTurnData({ turn, textVersion, data }) {
      const key = turnKeys.get(turn)
      if (!key) throw Object.assign(new Error('missing turn'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' })
      if (textVersion && textVersion !== key) throw Object.assign(new Error('stale'), { code: 'TAVERN_PLUGIN_STALE_VERSION' })
      turnDataStore.set(`${turn}:${key}`, structuredClone(data))
      return { turn, textVersion: key }
    },
    async readTurnData({ turn }) {
      for (let t = turn; t >= 1; t -= 1) {
        const key = turnKeys.get(t)
        const hit = key ? turnDataStore.get(`${t}:${key}`) : null
        if (hit) return { turn: t, textVersion: key, data: structuredClone(hit) }
      }
      return null
    },
    async saveGameData({ data }) {
      gameDataStore = structuredClone(data)
    },
    async readGameData() {
      return structuredClone(gameDataStore)
    },
    async publishState(payload) {
      published.push(payload)
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })

  assert.ok(registeredTools.has('phone_wechat'), '应注册前台工具 phone_wechat')
  assert.ok(registeredTools.has('phone_moment'), '应注册前台工具 phone_moment')
  assert.deepEqual(registeredTools.get('phone_wechat').modes, ['play', 'story'])
  assert.ok(registeredHandles.has('linwei-mvu-controller/phone:state'))
  assert.ok(registeredHandles.has('linwei-mvu-controller/phone:wechat-send'))
  assert.ok(registeredHandles.has('linwei-mvu-controller/phone:moment-like'))
  assert.equal(turnSections.length, 2)
  assert.ok(turnSections.some(s => s.name === 'linwei-phone-inbox'))
  assert.ok(turnSections.some(s => s.name === 'linwei-appointments-reminder'))

  const gameId = 'game_phone_test'
  // Turn 1: 玩家发微信
  const sendRes = await registeredHandles.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '在咖啡馆画画吗？',
  })
  assert.equal(sendRes.triggerMainChat, true)
  assert.equal(sendRes.phone.messages.length, 1)

  // turnSection 收到 [手机微信] 输入时注入二选一分支指令 + 未读提醒
  const secWechat = await turnSections[0].text({ gameId, turn: 1, input: sendRes.mainChatText })
  assert.ok(secWechat.includes('二选一分支指令'))
  assert.ok(secWechat.includes('在咖啡馆画画吗？'))

  // Turn 2: 前台流式生成期间调用 phone_wechat（挂起缓冲 + 立刻 publishState）
  generating = true
  const toolResRaw = await registeredTools.get('phone_wechat').execute(
    { text: '嗯，靠窗位置光线很好', emoji: '☀️' },
    { agent: { session: { id: gameId } } },
  )
  const toolRes = JSON.parse(toolResRaw)
  assert.equal(toolRes.ok, true)
  assert.equal(toolRes.markedReadCount, 1)
  assert.ok(published.some(p => p.name === 'phone' && p.data.reason === 'phone_wechat'))

  // Turn 2 结算：写入 turn 2 快照
  generating = false
  currentTurn = 2
  turnKeys.set(2, 'v2')
  turnVars.set(2, turnVars.get(1))
  for (const fn of settledListeners) {
    await fn({ gameId, turn: 2, textVersion: 'v2', variables: turnVars.get(2) })
  }

  const stateAtTurn2 = await registeredHandles.get('linwei-mvu-controller/phone:state')({ gameId, turn: 2 })
  assert.equal(stateAtTurn2.phone.messages.length, 2)
  assert.equal(stateAtTurn2.isLatest, true)
  assert.equal(stateAtTurn2.latestTurn, 2)
  assert.equal(stateAtTurn2.statData.时空.当前时间, '14:00')

  // 历史轮次读取（turn=1 < latestTurn=2）标记 isLatest: false，且第 1 轮尚未污染任何第 2 轮手机消息
  const histState = await registeredHandles.get('linwei-mvu-controller/phone:state')({ gameId, turn: 1 })
  assert.equal(histState.isLatest, false)
  assert.equal(histState.phone.messages.length, 0)

  // 剧情回退到 Turn 1（story-rewound）：第 2 轮的玩家发微信与林微回复一并随时间线干净消失
  currentTurn = 1
  turnKeys.delete(2)
  listeners.get('story-rewound')?.({ gameId })
  // 等待异步 invalidate 完成
  await new Promise(resolve => setTimeout(resolve, 10))

  const stateAfterRewind = await registeredHandles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(stateAfterRewind.phone.messages.length, 0, '回退到第 1 轮后，第 2 轮玩家与林微微信应一并清空回到初始态')
})

test('mvu-plugin/client.js 语法校验、ModuleLoader 面板注册与 package.json exports 配置', () => {
  const pkg = JSON.parse(readFileSync(new URL('../mvu-plugin/package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(Array.isArray(pkg.dsh?.client?.inject) && pkg.dsh.client.inject.includes('dsh-tavern-plugin'))

  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  // 编译语法检查
  const script = new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' })

  let loadedModule = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(def) {
          loadedModule = def
        },
      },
    },
    document: undefined,
  }
  script.runInNewContext(sandbox)

  assert.ok(loadedModule, 'client.js 应调用 window.__ModuleLoader__.load')
  assert.equal(loadedModule.id, 'linwei-mvu-controller')

  const fakeReact = {
    createElement: () => null,
    useState: init => [init, () => {}],
    useEffect: () => {},
    useCallback: fn => fn,
    useRef: init => ({ current: init }),
  }
  const mod = loadedModule.factory(id => (id === 'react' ? fakeReact : null))
  assert.equal(mod.name, 'linwei-mvu-controller')
  assert.deepEqual([...mod.inject], ['tavernUi'])

  const panels = []
  const statusSections = []
  const composerActions = []
  const turnViews = []
  mod.apply({
    tavernUi: {
      registerPanel(spec) {
        panels.push(spec)
      },
      registerStatusSection(spec) {
        statusSections.push(spec)
      },
      registerComposerAction(spec) {
        composerActions.push(spec)
      },
      registerTurnView(spec) {
        turnViews.push(spec)
      },
      watchState() {
        return () => {}
      },
    },
  })
  assert.equal(panels.length, 0, '不应再注册外部独立随身手机面板 registerPanel')
  assert.equal(composerActions.length, 0, '不应再注册输入框旁多余按钮 registerComposerAction')
  assert.equal(turnViews.length, 0, '不应塞在正文气泡里 registerTurnView')

  assert.equal(statusSections.length, 1, '应仅通过 registerStatusSection 常驻右侧栏酒馆状态页')
  assert.equal(statusSections[0].id, 'linwei-status-bar')
  assert.equal(statusSections[0].title, '林微状态与手机')
  assert.equal(typeof statusSections[0].render, 'function')

  // 校验一体化 5 页签与细长竖屏拟真手机样式（width: min(320px, 100%), height: 576px）
  assert.ok(mod.__test.UNIFIED_CSS.includes('repeat(5, minmax(0, 1fr))'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('width: min(320px, 100%);'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('height: 576px;'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-iphone'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-island'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-tabbar'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-home-bar'))
  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-cycle-legend'))

  // 校验 card-source 不再把 <mvu-status/> 替换成重复 iframe
  const builtCard = buildMvuCard()
  assert.equal(
    builtCard.data.extensions.regex_scripts.some(r => r.id === 'linwei-mvu-status-view'),
    false,
    '旧版 <mvu-status/> iframe 替换正则应已移除避免重复渲染',
  )
})

test('随身手机持久化回归：前台生成中调 phone_wechat → 生成结束/结算窗口期读 phone:state → turn-settled → 插件冷重启不丢失，且回退可还原', async () => {
  // 模拟宿主持久化磁盘存储（跨插件热重载/冷重启持久存在）
  const turnDataStore = new Map() // `${turn}:${key}` -> data
  let gameDataStore = null

  let currentTurn = 3
  let generating = false
  let settling = false
  let settled = true
  const turnKeys = new Map([[3, 'v3']])
  const turnVars = new Map([
    [
      3,
      {
        stat_data: makeBaseline({
          时空: { 累计天数: 1, 当前时间: '12:15', 主角位置: '客厅画架', 林微位置: '客厅画架' },
          日程: { 林微在场状态: '同处一室' },
        }),
      },
    ],
  ])

  function mountPluginInstance() {
    const tools = new Map()
    const handles = new Map()
    const listeners = new Map()
    const settledHandlers = []
    const mockTavern = {
      registerMvuController() {},
      registerWorldbookGate() {},
      registerTool(spec) {
        tools.set(spec.name, spec)
      },
      turnSection() {},
      handle(name, fn) {
        handles.set(name, fn)
      },
      on(event, fn) {
        listeners.set(event, fn)
      },
      onTurnSettled(fn) {
        settledHandlers.push(fn)
      },
      onTimelineChanged() {},
      onGameRemoved() {},
      async getTurnState() {
        return {
          turn: currentTurn,
          textVersion: turnKeys.get(currentTurn) || null,
          generating,
          settling,
          settled,
        }
      },
      async getTurn({ turn }) {
        const vars = turnVars.get(turn)
        return vars ? { turn, textVersion: turnKeys.get(turn), variables: vars } : null
      },
      async saveTurnData({ turn, textVersion, data }) {
        const key = turnKeys.get(turn)
        if (!key) throw Object.assign(new Error('missing turn'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' })
        if (textVersion && textVersion !== key) {
          throw Object.assign(new Error('stale'), { code: 'TAVERN_PLUGIN_STALE_VERSION' })
        }
        turnDataStore.set(`${turn}:${key}`, structuredClone(data))
        return { turn, textVersion: key }
      },
      async readTurnData({ turn }) {
        for (let t = turn; t >= 1; t -= 1) {
          const key = turnKeys.get(t)
          const hit = key ? turnDataStore.get(`${t}:${key}`) : null
          if (hit) return { turn: t, textVersion: key, data: structuredClone(hit) }
        }
        return null
      },
      async saveGameData({ data }) {
        gameDataStore = structuredClone(data)
      },
      async readGameData() {
        return structuredClone(gameDataStore)
      },
      async publishState() {},
    }
    linweiPlugin.apply({ tavern: mockTavern })
    return { tools, handles, listeners, settledHandlers }
  }

  const gameId = 'game_persist_regression'
  const inst1 = mountPluginInstance()

  // Turn 3：陈言发微信
  const sent = await inst1.handles.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '初次见面，请多关照❤️',
  })
  assert.equal(sent.ok, true)
  assert.equal(sent.phone.messages.length, 1)
  assert.equal(sent.phone.messages[0].status, 'unread')

  // Turn 4 开始前台流式生成（此时 currentTurn 仍为 3，Turn 4 尚未落盘）
  generating = true
  settling = false
  settled = true
  const toolReply = JSON.parse(
    await inst1.tools.get('phone_wechat').execute(
      { text: '嗯...也请你多关照', emoji: '😊' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(toolReply.ok, true)
  assert.equal(toolReply.markedReadCount, 1)

  // 关键竞态窗口：正文刚写完、进入后台结算（generating=false, settling=true, turn=4），
  // 此时前端刷新触发 phone:state，绝不能读回 Turn 3 旧快照把 pending 冲掉！
  generating = false
  settling = true
  settled = false
  currentTurn = 4
  turnKeys.set(4, 'v4')
  turnVars.set(4, turnVars.get(3))

  const midSettlingState = await inst1.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(midSettlingState.phone.messages.length, 2, '结算窗口期内必须保留林微回复')
  assert.equal(midSettlingState.phone.messages[0].status, 'read', '结算窗口期内陈言消息必须保持已读')
  assert.equal(midSettlingState.phone.messages[1].text, '嗯...也请你多关照')

  // Turn 4 结算完成，onTurnSettled 正式写入 saveTurnData(turn=4, key='v4')
  settling = false
  settled = true
  for (const fn of inst1.settledHandlers) {
    await fn({ gameId, turn: 4, textVersion: 'v4', variables: turnVars.get(4) })
  }

  // 模拟插件冷重启 / 页面刷新（全新实例、内存 cache 与 pendingByGame 全部清空）
  const inst2 = mountPluginInstance()
  const afterReload = await inst2.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterReload.phone.messages.length, 2, '冷重启后林微第 4 轮回复绝不能丢失')
  assert.equal(afterReload.phone.messages[0].status, 'read', '冷重启后陈言消息必须仍为已读')
  assert.equal(afterReload.phone.messages[1].text, '嗯...也请你多关照')
  assert.equal(afterReload.phone.messages[1].emoji, '😊')

  // 模拟自愈场景：Turn 5 生成中调 phone_wechat 后未触发 onTurnSettled 就直接冷重启
  generating = true
  settling = false
  settled = true
  await inst2.tools.get('phone_wechat').execute(
    { text: '下午一起去咖啡馆吗？' },
    { agent: { session: { id: gameId } } },
  )
  generating = false
  settling = false
  settled = true
  currentTurn = 5
  turnKeys.set(5, 'v5')
  turnVars.set(5, turnVars.get(4))

  const inst3 = mountPluginInstance()
  const afterSelfHeal = await inst3.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterSelfHeal.phone.messages.length, 3, '错过 onTurnSettled 后冷重启也应自愈恢复并刷盘')
  assert.equal(afterSelfHeal.phone.messages[2].text, '下午一起去咖啡馆吗？')
  assert.ok(turnDataStore.has('5:v5'), '自愈应把第 5 轮手机快照正式写入 saveTurnData')

  // 剧情回退到 Turn 3：第 4 轮的玩家发微信与林微回复、第 5 轮回复均不残留，干净回到第 3 轮初始态
  currentTurn = 3
  turnKeys.delete(4)
  turnKeys.delete(5)
  inst3.listeners.get('story-rewound')?.({ gameId })
  await new Promise(resolve => setTimeout(resolve, 10))
  const afterRewind = await inst3.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterRewind.phone.messages.length, 0, '回退到第 3 轮应彻底清空第 4/5 轮微信记录')
})

test('随身手机自主互动：各自独处/生活节点放行、3 轮冷却 0 Token 静默、洗浴/入睡拦截与主动调用更新 lastProactiveTurn 与红点', () => {
  const init = createInitialPhoneState()
  assert.equal(init.lastProactiveTurn, -99)

  const quietTogetherCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '12:10', 主角位置: '客厅画架', 林微位置: '客厅画架', 是否同处一室: true },
      日程: { 林微在场状态: '同处一室' },
      系统门控: { 应当注入时空: false, 应当注入日程: false },
    }),
  })
  const apartCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '15:00', 主角位置: '公司', 林微位置: '街角咖啡馆', 是否同处一室: false },
      日程: { 林微在场状态: '各自独处' },
      系统门控: { 应当注入时空: false, 应当注入日程: false },
    }),
  })
  const lifeNodeCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 当前时间: '08:00', 主角位置: '开放厨房', 林微位置: '开放厨房', 是否同处一室: true },
      日程: { 林微在场状态: '同处一室' },
      系统门控: { 应当注入时空: false, 应当注入日程: true },
    }),
  })
  const bathCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '22:00', 主角位置: '客厅沙发', 林微位置: '浴室', 是否同处一室: false },
      日程: { 林微在场状态: '洗浴中' },
      系统门控: { 应当注入时空: true, 应当注入日程: true },
    }),
  })
  const sleepCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '23:10', 主角位置: '我的卧室', 林微位置: '林微卧室', 是否同处一室: false },
      日程: { 林微在场状态: '已入睡' },
      系统门控: { 应当注入时空: true, 应当注入日程: true },
    }),
  })

  // 同处一室且非生活节点：0 Token 静默
  assert.equal(buildPhoneTurnReminder(init, quietTogetherCtx, '我倒了杯水坐回沙发', 4), '')
  // 洗浴中 / 已入睡：即使满足生活节点或独处也绝不触发主动提示
  assert.equal(buildPhoneTurnReminder(init, bathCtx, '我在客厅看书', 4), '')
  assert.equal(buildPhoneTurnReminder(init, sleepCtx, '我回卧室准备睡了', 4), '')

  // 各自独处：放行自主互动提示
  const apartHint = buildPhoneTurnReminder(init, apartCtx, '我在公司工位伸了个懒腰', 4)
  assert.ok(apartHint.includes('[随身手机 · 自主互动]'))
  assert.ok(apartHint.includes('phone_wechat'))
  assert.ok(apartHint.includes('phone_moment'))

  // 新时段/日程生活节点：即使同处一室也放行自主互动提示
  const nodeHint = buildPhoneTurnReminder(init, lifeNodeCtx, '早安，新的一天开始了', 4)
  assert.ok(nodeHint.includes('[随身手机 · 自主互动]'))

  // 第 4 轮林微主动发微信：更新 lastProactiveTurn=4 且点亮未读红点
  const proactiveWechat = applyLinweiWechatTool(
    init,
    { text: '下午咖啡馆的阳光特别好，刚画完一页分镜' },
    apartCtx,
    { markProactive: true, proactiveTurn: 4 },
  )
  assert.equal(proactiveWechat.ok, true)
  assert.equal(proactiveWechat.state.lastProactiveTurn, 4)
  assert.equal(proactiveWechat.state.unreadFromLinwei, 1)

  // 3 轮冷却期内（第 5、6 轮）：0 Token 静默
  assert.equal(buildPhoneTurnReminder(proactiveWechat.state, apartCtx, '继续写方案', 5), '')
  assert.equal(buildPhoneTurnReminder(proactiveWechat.state, lifeNodeCtx, '下班准备回去', 6), '')

  // 第 7 轮（7 - 4 >= 3）：冷却结束，重新放行
  const unlockedHint = buildPhoneTurnReminder(proactiveWechat.state, apartCtx, '走出公司大楼', 7)
  assert.ok(unlockedHint.includes('[随身手机 · 自主互动]'))

  // 第 7 轮林微主动发朋友圈：同样更新 lastProactiveTurn=7 并递增未读红点
  const proactiveMoment = applyLinweiMomentTool(
    proactiveWechat.state,
    { action: 'post', text: '傍晚的云像水彩晕开的橘粉色', location: '街角咖啡馆' },
    apartCtx,
    { markProactive: true, proactiveTurn: 7 },
  )
  assert.equal(proactiveMoment.ok, true)
  assert.equal(proactiveMoment.state.lastProactiveTurn, 7)
  assert.equal(proactiveMoment.state.unreadFromLinwei, 2)
  assert.equal(buildPhoneTurnReminder(proactiveMoment.state, apartCtx, '路过街角', 9), '', '第 9 轮仍在 3 轮冷却内')
  assert.ok(buildPhoneTurnReminder(proactiveMoment.state, apartCtx, '回到公寓楼下', 10).includes('[随身手机 · 自主互动]'))
})

test('随身手机多轮回退回归：Turn1(无消息) → Turn2(玩家发+林微回) → Turn3(林微主动发) → 退Turn2 → 再退Turn1 并实时 publishState', async () => {
  const turnDataStore = new Map()
  let gameDataStore = null
  const published = []
  let currentTurn = 1
  let generating = false
  let settling = false
  let settled = true
  const turnKeys = new Map([[1, 'v1']])
  const turnVars = new Map([
    [
      1,
      {
        stat_data: makeBaseline({
          时空: { 累计天数: 1, 当前时间: '12:00', 主角位置: '客厅画架', 林微位置: '客厅画架', 是否同处一室: true },
          日程: { 林微在场状态: '同处一室' },
        }),
      },
    ],
  ])

  const tools = new Map()
  const handles = new Map()
  const listeners = new Map()
  const settledHandlers = []
  const timelineHandlers = []

  linweiPlugin.apply({
    tavern: {
      registerMvuController() {},
      registerWorldbookGate() {},
      registerTool(spec) { tools.set(spec.name, spec) },
      turnSection() {},
      handle(name, fn) { handles.set(name, fn) },
      on(event, fn) { listeners.set(event, fn) },
      onTurnSettled(fn) { settledHandlers.push(fn) },
      onTimelineChanged(fn) { timelineHandlers.push(fn) },
      onGameRemoved() {},
      async getTurnState() {
        return { turn: currentTurn, textVersion: turnKeys.get(currentTurn) || null, generating, settling, settled }
      },
      async getTurn({ turn }) {
        const vars = turnVars.get(turn)
        return vars ? { turn, textVersion: turnKeys.get(turn), variables: vars } : null
      },
      async saveTurnData({ turn, textVersion, data }) {
        const key = turnKeys.get(turn)
        if (!key) throw Object.assign(new Error('missing turn'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' })
        if (textVersion && textVersion !== key) throw Object.assign(new Error('stale'), { code: 'TAVERN_PLUGIN_STALE_VERSION' })
        turnDataStore.set(`${turn}:${key}`, structuredClone(data))
        return { turn, textVersion: key }
      },
      async readTurnData({ turn }) {
        for (let t = turn; t >= 1; t -= 1) {
          const key = turnKeys.get(t)
          const hit = key ? turnDataStore.get(`${t}:${key}`) : null
          if (hit) return { turn: t, textVersion: key, data: structuredClone(hit) }
        }
        return null
      },
      async saveGameData({ data }) { gameDataStore = structuredClone(data) },
      async readGameData() { return structuredClone(gameDataStore) },
      async publishState(payload) { published.push(payload) },
    },
  })

  const gameId = 'game_multi_rollback'

  // Turn 1：开局无手机消息，2 条初始朋友圈
  const st1 = await handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(st1.phone.messages.length, 0)
  assert.equal(st1.phone.moments.length, 2)

  // Turn 2：玩家清醒发微信（暂存到 pending 归属 Turn 2，不污染 Turn 1）→ 生成 Turn 2 时林微回复 → Turn 2 结算
  await handles.get('linwei-mvu-controller/phone:wechat-send')({ gameId, text: '下午好，咖啡馆人多吗？' })
  assert.equal(turnDataStore.has('1:v1'), false, '触发主对话的玩家微信绝不能写进上一轮 Turn 1 的 saveTurnData')

  generating = true
  settled = true
  await tools.get('phone_wechat').execute(
    { text: '靠窗刚好还有位子', emoji: '☕' },
    { agent: { session: { id: gameId } } },
  )
  generating = false
  currentTurn = 2
  turnKeys.set(2, 'v2')
  turnVars.set(2, turnVars.get(1))
  for (const fn of settledHandlers) {
    await fn({ gameId, turn: 2, textVersion: 'v2', variables: turnVars.get(2) })
  }

  // Turn 3：林微主动发微信 → Turn 3 结算
  generating = true
  await tools.get('phone_wechat').execute(
    { text: '刚画完一张线稿，晚上一起做饭吗？' },
    { agent: { session: { id: gameId } } },
  )
  generating = false
  currentTurn = 3
  turnKeys.set(3, 'v3')
  turnVars.set(3, turnVars.get(2))
  for (const fn of settledHandlers) {
    await fn({ gameId, turn: 3, textVersion: 'v3', variables: turnVars.get(3) })
  }

  const st3 = await handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(st3.phone.messages.length, 3)

  // 回退到 Turn 2：Turn 3 主动消息消失，Turn 2 两条消息保留，且 publishState 实时通知前端
  published.length = 0
  currentTurn = 2
  turnKeys.delete(3)
  for (const fn of timelineHandlers) fn({ gameId, kind: 'rollback', turn: 2, textVersion: 'v2' })
  await new Promise(resolve => setTimeout(resolve, 15))

  const afterBackTo2 = await handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterBackTo2.phone.messages.length, 2, '回退到 Turn 2 后 Turn 3 主动消息应消失，Turn 2 保留')
  assert.equal(afterBackTo2.phone.messages[1].text, '靠窗刚好还有位子')
  assert.ok(
    published.some(p => p.name === 'phone' && p.data.reason === 'timeline-changed' && p.data.turn === 2),
    '回退到 Turn 2 后应立即 publishState 通知前端刷新',
  )

  // 再回退到 Turn 1：Turn 2 的玩家消息与林微回复全部清空，恢复 0 条微信 + 2 条初始朋友圈，且实时 publishState
  published.length = 0
  currentTurn = 1
  turnKeys.delete(2)
  listeners.get('story-rewound')?.({ gameId, kind: 'rollback' })
  await new Promise(resolve => setTimeout(resolve, 15))

  const afterBackTo1 = await handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterBackTo1.phone.messages.length, 0, '回退到 Turn 1 后 Turn 2 的玩家与林微消息必须全部清空')
  assert.equal(afterBackTo1.phone.moments.length, 2, '回退到 Turn 1 后应恢复初始朋友圈')
  assert.ok(
    published.some(p => p.name === 'phone' && p.data.reason === 'timeline-changed' && p.data.turn === 1),
    '回退到 Turn 1 后应立即 publishState 通知前端刷新',
  )
})

test('随身手机占位消息 key 变更回归：Turn N(发午饭+消息A+占位key→最终key结算) → 冷重载 → Turn N+1(/debug+消息B+结算) → 冷重启全保留 → 回退精准还原', async () => {
  const turnDataStore = new Map()
  let gameDataStore = null
  let currentTurn = 4
  let generating = false
  let settling = false
  let settled = true
  const turnKeys = new Map([[4, 'v4_final']])
  const baseStat = {
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '12:10', 主角位置: '客厅沙发', 林微位置: '林微卧室', 是否同处一室: false },
      日程: { 林微在场状态: '各自独处' },
    }),
  }
  const turnVars = new Map([[4, baseStat]])

  function mountInstance() {
    const tools = new Map()
    const handles = new Map()
    const listeners = new Map()
    const settledHandlers = []
    const timelineHandlers = []
    const sections = []

    linweiPlugin.apply({
      tavern: {
        registerMvuController() {},
        registerWorldbookGate() {},
        registerTool(spec) { tools.set(spec.name, spec) },
        turnSection(spec) { sections.push(spec) },
        handle(name, fn) { handles.set(name, fn) },
        on(event, fn) { listeners.set(event, fn) },
        onTurnSettled(fn) { settledHandlers.push(fn) },
        onTimelineChanged(fn) { timelineHandlers.push(fn) },
        onGameRemoved() {},
        async getTurnState() {
          return { turn: currentTurn, textVersion: turnKeys.get(currentTurn) || null, generating, settling, settled }
        },
        async getTurn({ turn }) {
          const vars = turnVars.get(turn)
          return vars ? { turn, textVersion: turnKeys.get(turn), variables: vars } : null
        },
        async saveTurnData({ turn, textVersion, data }) {
          const key = turnKeys.get(turn)
          if (!key) throw Object.assign(new Error('missing turn'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' })
          if (textVersion && textVersion !== key) throw Object.assign(new Error('stale'), { code: 'TAVERN_PLUGIN_STALE_VERSION' })
          turnDataStore.set(`${turn}:${key}`, structuredClone(data))
          return { turn, textVersion: key }
        },
        async readTurnData({ turn }) {
          for (let t = turn; t >= 1; t -= 1) {
            const key = turnKeys.get(t)
            const hit = key ? turnDataStore.get(`${t}:${key}`) : null
            if (hit) return { turn: t, textVersion: key, data: structuredClone(hit) }
          }
          return null
        },
        async saveGameData({ data }) { gameDataStore = structuredClone(data) },
        async readGameData() { return structuredClone(gameDataStore) },
        async publishState() {},
      },
    })
    return { tools, handles, listeners, settledHandlers, timelineHandlers, sections }
  }

  const gameId = 'game_placeholder_key_overwrite_regression'
  const inst1 = mountInstance()

  // Turn N (Turn 8)：玩家先在手机发「一起出去吃午饭吗」
  const playerSent = await inst1.handles.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '一起出去吃午饭吗',
  })
  assert.equal(playerSent.ok, true)
  assert.equal(playerSent.triggerMainChat, true)

  // 精确复现真实 DSH Tavern 宿主行为：
  // 前台工具执行时，宿主已提前写入空占位 assistant 消息（turn=8, key='v8_placeholder', generating=false, settled=true）
  currentTurn = 8
  turnKeys.set(8, 'v8_placeholder')
  turnVars.set(8, baseStat)
  generating = false
  settling = false
  settled = true

  await inst1.sections[0].text({
    gameId,
    turn: 8,
    input: '[手机微信] 我给林微发了条微信：「一起出去吃午饭吗」',
  })

  const msgARes = JSON.parse(
    await inst1.tools.get('phone_wechat').execute(
      { text: '好呀，正好我也还没吃', emoji: '🍚' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(msgARes.ok, true)

  // 占位阶段 UI 读取 phone:state 必须实时看到消息 A，且绝不能提前落盘到占位 key v8_placeholder
  const midTurn8 = await inst1.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    midTurn8.phone.messages.map(m => m.text),
    ['一起出去吃午饭吗', '好呀，正好我也还没吃'],
  )
  assert.equal(turnDataStore.has('8:v8_placeholder'), false, '绝不能把工具写入提前锚定到占位消息 key')

  // 前台正文写完并结算：Turn 8 key 从 v8_placeholder 变为 v8_final，宿主同时触发 turn-settled（无 textVersion）与 onTurnSettled
  turnKeys.set(8, 'v8_final')
  settling = false
  settled = true
  await Promise.all([
    Promise.resolve(inst1.listeners.get('turn-settled')?.({ event: 'turn-settled', gameId, turn: 8 })),
    ...inst1.settledHandlers.map(fn => fn({ gameId, turn: 8, textVersion: 'v8_final', variables: baseStat })),
  ])
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.equal(turnDataStore.has('8:v8_final'), true, 'Turn 8 结算后必须写入最终 key v8_final 的 saveTurnData')

  // 模拟插件热重载（清空全部内存缓存）后进入 Turn N+1（Turn 9：/debug 她上厕所，继续给我聊天）
  const inst2 = mountInstance()
  currentTurn = 9
  turnKeys.set(9, 'v9_placeholder')
  turnVars.set(9, baseStat)
  generating = false
  settling = false
  settled = true

  await inst2.sections[0].text({
    gameId,
    turn: 9,
    input: '/debug 她上厕所，继续给我聊天',
  })

  const msgBText = '刚在忙，才看到消息😅 今天中午我得赶画稿，随便热点东西吃就行，就不出门啦～改天一起？'
  const msgBRes = JSON.parse(
    await inst2.tools.get('phone_wechat').execute(
      { text: msgBText, emoji: '😊' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(msgBRes.ok, true)
  assert.equal(turnDataStore.has('9:v9_placeholder'), false, 'Turn 9 工具写入同样绝不能提前落盘到占位 key')

  // Turn 9 正文写完并结算：key 变为 v9_final
  turnKeys.set(9, 'v9_final')
  await Promise.all([
    Promise.resolve(inst2.listeners.get('turn-settled')?.({ event: 'turn-settled', gameId, turn: 9 })),
    ...inst2.settledHandlers.map(fn => fn({ gameId, turn: 9, textVersion: 'v9_final', variables: baseStat })),
  ])
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.equal(turnDataStore.has('9:v9_final'), true, 'Turn 9 结算后必须写入最终 key v9_final 的 saveTurnData')

  // 冷重启清空全部内存缓存重读：三条消息必须按顺序完整存在，绝不覆盖上一轮消息 A
  const inst3 = mountInstance()
  const afterColdRestart = await inst3.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    afterColdRestart.phone.messages.map(m => ({ sender: m.sender, text: m.text })),
    [
      { sender: 'chenyan', text: '一起出去吃午饭吗' },
      { sender: 'linwei', text: '好呀，正好我也还没吃' },
      { sender: 'linwei', text: msgBText },
    ],
    '冷重启重读后，玩家消息、消息 A、消息 B 三条必须完整按序保留',
  )

  // 回退到 Turn N（Turn 8）：消息 B 消失，玩家消息与消息 A 完整保留
  currentTurn = 8
  turnKeys.delete(9)
  for (const fn of inst3.timelineHandlers) fn({ gameId, kind: 'rollback', turn: 8, textVersion: 'v8_final' })
  await new Promise(resolve => setTimeout(resolve, 15))
  const afterBackToN = await inst3.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    afterBackToN.phone.messages.map(m => ({ sender: m.sender, text: m.text })),
    [
      { sender: 'chenyan', text: '一起出去吃午饭吗' },
      { sender: 'linwei', text: '好呀，正好我也还没吃' },
    ],
    '回退到 Turn N 后消息 B 应消失，玩家消息与消息 A 必须完整保留',
  )

  // 再回退到 Turn N-1（Turn 4）：玩家消息与消息 A 全部干净消失
  currentTurn = 4
  turnKeys.delete(8)
  inst3.listeners.get('story-rewound')?.({ gameId })
  await new Promise(resolve => setTimeout(resolve, 15))
  const afterBackToPrev = await inst3.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterBackToPrev.phone.messages.length, 0, '回退到 Turn N-1 后消息 A 与玩家消息应全部消失')
})

test('随身手机重生成与切版本严格对齐 (turn, textVersion)：Turn 6 基线 → Turn 7 版本 A(3条厕所) → 重生成版本 B(1条客厅) → 重生成版本 C(分支B不调工具) → 切回版本 A/B 精准还原', async () => {
  const turnDataStore = new Map() // `${turn}:${key}` -> data
  let gameDataStore = null
  const published = []

  let currentTurn = 6
  let generating = false
  let settling = false
  let settled = true
  const turnKeys = new Map([[6, 'hash6']])
  const baseStat = {
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 当前时间: '14:20', 主角位置: '客厅沙发', 林微位置: '客厅画架', 是否同处一室: true },
      日程: { 林微在场状态: '同处一室' },
    }),
  }
  const turnVars = new Map([[6, baseStat]])

  function mountInstance() {
    const tools = new Map()
    const handles = new Map()
    const listeners = new Map()
    const settledHandlers = []
    const timelineHandlers = []
    const sections = []

    linweiPlugin.apply({
      tavern: {
        registerMvuController() {},
        registerWorldbookGate() {},
        registerTool(spec) { tools.set(spec.name, spec) },
        turnSection(spec) { sections.push(spec) },
        handle(name, fn) { handles.set(name, fn) },
        on(event, fn) { listeners.set(event, fn) },
        onTurnSettled(fn) { settledHandlers.push(fn) },
        onTimelineChanged(fn) { timelineHandlers.push(fn) },
        onGameRemoved() {},
        async getTurnState() {
          return {
            turn: currentTurn,
            textVersion: turnKeys.get(currentTurn) || null,
            generating,
            settling,
            settled,
          }
        },
        async getTurn({ turn }) {
          const vars = turnVars.get(turn)
          return vars ? { turn, textVersion: turnKeys.get(turn), variables: vars } : null
        },
        async saveTurnData({ turn, textVersion, data }) {
          const key = turnKeys.get(turn)
          if (!key) throw Object.assign(new Error('missing turn'), { code: 'TAVERN_PLUGIN_TURN_UNAVAILABLE' })
          if (textVersion && textVersion !== key) {
            throw Object.assign(new Error('stale'), { code: 'TAVERN_PLUGIN_STALE_VERSION' })
          }
          turnDataStore.set(`${turn}:${key}`, structuredClone(data))
          return { turn, textVersion: key }
        },
        async readTurnData({ turn }) {
          for (let t = turn; t >= 1; t -= 1) {
            const key = turnKeys.get(t)
            const hit = key ? turnDataStore.get(`${t}:${key}`) : null
            if (hit) return { turn: t, textVersion: key, data: structuredClone(hit) }
          }
          return null
        },
        async saveGameData({ data }) { gameDataStore = structuredClone(data) },
        async readGameData() { return structuredClone(gameDataStore) },
        async publishState(payload) { published.push(payload) },
      },
    })
    return { tools, handles, listeners, settledHandlers, timelineHandlers, sections }
  }

  const gameId = 'game_regen_version_alignment'
  const inst = mountInstance()

  // Turn 6 基线：已有 1 条林微的历史微信并已结算落盘到 6:hash6
  generating = true
  settled = false
  await inst.tools.get('phone_wechat').execute(
    { text: '我先回房间拿个画本' },
    { agent: { session: { id: gameId } } },
  )
  generating = false
  settled = true
  for (const fn of inst.settledHandlers) {
    await fn({ gameId, turn: 6, textVersion: 'hash6', variables: baseStat })
  }
  assert.equal(turnDataStore.has('6:hash6'), true)
  assert.equal(gameDataStore.mirror.turn, 6)
  assert.equal(gameDataStore.mirror.textVersion, 'hash6')

  // Turn 7 版本 A：玩家在手机发「你还好吗？」→ 林微连发 3 条厕所微信 → 结算为 (7, hashA)
  const sent = await inst.handles.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '你还好吗？',
  })
  assert.equal(sent.ok, true)
  assert.equal(sent.mainChatText, '[手机微信] 我给林微发了条微信：「你还好吗？」')

  currentTurn = 7
  turnKeys.set(7, 'v7_placeholder_A')
  turnVars.set(7, baseStat)
  generating = true
  settled = false

  const reminderA = await inst.sections[0].text({
    gameId,
    turn: 7,
    input: sent.mainChatText,
  })
  assert.ok(reminderA.includes('你还好吗？'), '版本 A turnSection 应包含玩家本轮未读微信')

  for (const text of ['没事没事，就是突然想上个厕所', '你别瞎担心啦', '马上出来～']) {
    const r = JSON.parse(
      await inst.tools.get('phone_wechat').execute({ text }, { agent: { session: { id: gameId } } }),
    )
    assert.equal(r.ok, true)
  }

  generating = false
  settled = true
  turnKeys.set(7, 'hashA')
  for (const fn of inst.settledHandlers) {
    await fn({ gameId, turn: 7, textVersion: 'hashA', variables: baseStat })
  }

  const stateA = await inst.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateA.phone.messages.map(m => ({ sender: m.sender, text: m.text, status: m.status })),
    [
      { sender: 'linwei', text: '我先回房间拿个画本', status: 'read' },
      { sender: 'chenyan', text: '你还好吗？', status: 'read' },
      { sender: 'linwei', text: '没事没事，就是突然想上个厕所', status: 'read' },
      { sender: 'linwei', text: '你别瞎担心啦', status: 'read' },
      { sender: 'linwei', text: '马上出来～', status: 'read' },
    ],
  )
  assert.equal(turnDataStore.has('7:hashA'), true)
  assert.equal(gameDataStore.mirror.turn, 7)
  assert.equal(gameDataStore.mirror.textVersion, 'hashA')

  // 对 Turn 7 点击「重新生成」得到版本 B：
  // 此时宿主甚至可能还没切换旧 textVersion（或切为占位 key），必须严格从 Turn 6 +「你还好吗？」起步，彻底隔绝版本 A 的 3 条厕所消息
  published.length = 0
  turnKeys.set(7, 'v7_placeholder_B')
  generating = true
  settled = false

  const reminderB = await inst.sections[0].text({
    gameId,
    turn: 7,
    input: '[手机微信] 我给林微发了条微信：「你还好吗？」',
  })
  assert.ok(reminderB.includes('你还好吗？'), '重生成版本 B 时玩家消息「你还好吗？」必须准确还原为未读')

  // 生成中尚未调用工具时读取 phone:state：版本 A 的 3 条厕所消息已消失，且「你还好吗？」只出现一次
  const midStateB = await inst.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    midStateB.phone.messages.map(m => ({ sender: m.sender, text: m.text, status: m.status })),
    [
      { sender: 'linwei', text: '我先回房间拿个画本', status: 'read' },
      { sender: 'chenyan', text: '你还好吗？', status: 'unread' },
    ],
  )

  const replyB = JSON.parse(
    await inst.tools.get('phone_wechat').execute(
      { text: '我在客厅呢' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(replyB.ok, true)
  assert.equal(replyB.markedReadCount, 1)

  generating = false
  settled = true
  turnKeys.set(7, 'hashB')
  for (const fn of inst.settledHandlers) {
    await fn({ gameId, turn: 7, textVersion: 'hashB', variables: baseStat })
  }

  const stateB = await inst.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateB.phone.messages.map(m => ({ sender: m.sender, text: m.text, status: m.status })),
    [
      { sender: 'linwei', text: '我先回房间拿个画本', status: 'read' },
      { sender: 'chenyan', text: '你还好吗？', status: 'read' },
      { sender: 'linwei', text: '我在客厅呢', status: 'read' },
    ],
    '重生成版本 B 后，手机里必须彻底不见版本 A 的 3 条厕所消息，只保留 Turn 6 + 你还好吗？ + 我在客厅呢',
  )
  assert.equal(turnDataStore.has('7:hashB'), true)
  assert.equal(gameDataStore.mirror.turn, 7)
  assert.equal(gameDataStore.mirror.textVersion, 'hashB')
  assert.ok(published.some(p => p.name === 'phone' && p.data.reason === 'turn-settled' && p.data.turn === 7))

  // 冷重启后再读版本 B 依然完全一致
  const instReload = mountInstance()
  const stateBAfterReload = await instReload.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateBAfterReload.phone.messages.map(m => m.text),
    ['我先回房间拿个画本', '你还好吗？', '我在客厅呢'],
  )

  // 再对 Turn 7 重新生成版本 C（林微走分支 B，不调用 phone_wechat）：
  published.length = 0
  turnKeys.set(7, 'v7_placeholder_C')
  generating = true
  settled = false

  await instReload.sections[0].text({
    gameId,
    turn: 7,
    input: '[手机微信] 我给林微发了条微信：「你还好吗？」',
  })

  // 分支 B 不调用任何手机工具，直接结算为 (7, hashC)
  generating = false
  settled = true
  turnKeys.set(7, 'hashC')
  for (const fn of instReload.settledHandlers) {
    await fn({ gameId, turn: 7, textVersion: 'hashC', variables: baseStat })
  }

  assert.equal(turnDataStore.has('7:hashC'), true, '即使分支 B 未调用手机工具，turn-settled 也必须锚定落盘到 7:hashC')
  assert.equal(gameDataStore.mirror.turn, 7)
  assert.equal(gameDataStore.mirror.textVersion, 'hashC')
  assert.ok(published.some(p => p.name === 'phone' && p.data.reason === 'turn-settled' && p.data.turn === 7))

  const stateC = await instReload.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateC.phone.messages.map(m => ({ sender: m.sender, text: m.text, status: m.status })),
    [
      { sender: 'linwei', text: '我先回房间拿个画本', status: 'read' },
      { sender: 'chenyan', text: '你还好吗？', status: 'unread' },
    ],
    '版本 C（分支 B）中不得残留版本 A 或版本 B 的任何林微回复',
  )

  // 切回版本 A（onTimelineChanged + textVersion = hashA）：必须丢弃 hashC mirror 并准确还原版本 A 的 3 条厕所消息
  published.length = 0
  turnKeys.set(7, 'hashA')
  for (const fn of instReload.timelineHandlers) {
    fn({ gameId, kind: 'version-switch', turn: 7, textVersion: 'hashA' })
  }
  await new Promise(resolve => setTimeout(resolve, 15))

  assert.ok(
    published.some(p => p.name === 'phone' && p.data.reason === 'timeline-changed' && p.data.turn === 7),
    '切换版本后必须立即 publishPhone 刷新右侧手机 UI',
  )
  const restoredA = await instReload.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    restoredA.phone.messages.map(m => m.text),
    ['我先回房间拿个画本', '你还好吗？', '没事没事，就是突然想上个厕所', '你别瞎担心啦', '马上出来～'],
    '切回版本 A 必须准确还原版本 A 的 3 条消息',
  )

  // 即使未触发 onTimelineChanged，直接切换宿主 textVersion 到 hashB 时，loadPhoneState 也必须因 mirror/cache 版本不匹配而丢弃旧版本并精准读回版本 B
  turnKeys.set(7, 'hashB')
  const restoredB = await instReload.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    restoredB.phone.messages.map(m => m.text),
    ['我先回房间拿个画本', '你还好吗？', '我在客厅呢'],
    '切到版本 B 时必须丢弃 hashA 的缓存与 mirror，精准读回版本 B',
  )
})

test('随身手机纯文字模拟发照片：林微 phone_wechat 纯图/图文、玩家发照片、朋友圈配图、提示词、saveTurnData 持久化与重生成对齐', async () => {
  // 1. 初始朋友圈自带生活感纯文字照片描述
  const init = createInitialPhoneState()
  assert.ok(init.moments.length >= 2)
  assert.ok(init.moments[0].photo && init.moments[0].photo.length > 10, '初始朋友圈应自带纯文字照片描述')
  assert.ok(init.moments[1].photo && init.moments[1].photo.length > 10)

  const awakeCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:20', 主角位置: '开放厨房', 林微位置: '客厅画架' },
      日程: { 林微在场状态: '各自独处' },
    }),
  })

  // 2. 林微 phone_wechat：允许纯照片（无 text）、图文同发，超 200 字截断，text/photo 同空报错
  const emptyErr = applyLinweiWechatTool(init, { text: '', photo: '' }, awakeCtx)
  assert.equal(emptyErr.ok, false)

  const photoOnly = applyLinweiWechatTool(
    init,
    { photo: '客厅落地窗边刚勾完线的插画稿，旁边放着半杯红糖姜茶' },
    awakeCtx,
  )
  assert.equal(photoOnly.ok, true)
  assert.equal(photoOnly.message.text, '')
  assert.equal(photoOnly.message.photo, '客厅落地窗边刚勾完线的插画稿，旁边放着半杯红糖姜茶')

  const overlongPhoto = '光'.repeat(240)
  const textAndPhoto = applyLinweiWechatTool(
    photoOnly.state,
    { text: '刚画完给你看～', photo: overlongPhoto, emoji: '🎨' },
    awakeCtx,
  )
  assert.equal(textAndPhoto.ok, true)
  assert.equal(textAndPhoto.message.text, '刚画完给你看～')
  assert.equal(textAndPhoto.message.photo.length, 200, 'photo 描述应自动截断至 ≤200 字')
  assert.equal(textAndPhoto.message.emoji, '🎨')

  // sanitizePhoneState 保留纯照片消息与纯照片朋友圈
  const sanitized = sanitizePhoneState(textAndPhoto.state)
  assert.equal(sanitized.messages.length, 2)
  assert.equal(sanitized.messages[0].text, '')
  assert.equal(sanitized.messages[0].photo, '客厅落地窗边刚勾完线的插画稿，旁边放着半杯红糖姜茶')

  // 3. 玩家发照片（图文同发 & 纯照片）与 parsePlayerPhoneInput 往返解析
  const pCombo = applyPlayerWechatMessage(
    init,
    { text: '快趁热吃', photo: '餐桌上刚端上来的番茄牛腩面' },
    awakeCtx,
  )
  assert.equal(pCombo.ok, true)
  assert.equal(pCombo.message.photo, '餐桌上刚端上来的番茄牛腩面')
  assert.equal(pCombo.message.text, '快趁热吃')
  assert.equal(pCombo.mainChatText, '[手机微信] 我给林微发了条微信：[照片：餐桌上刚端上来的番茄牛腩面] 快趁热吃')
  assert.deepEqual(parsePlayerPhoneInput(pCombo.mainChatText), {
    type: 'wechat',
    text: '快趁热吃',
    photo: '餐桌上刚端上来的番茄牛腩面',
    mainChatText: pCombo.mainChatText,
  })

  const pOnly = applyPlayerWechatMessage(init, { photo: '阳台边刚浇过水的绿萝' }, awakeCtx)
  assert.equal(pOnly.ok, true)
  assert.equal(pOnly.message.text, '')
  assert.equal(pOnly.message.photo, '阳台边刚浇过水的绿萝')
  assert.equal(pOnly.mainChatText, '[手机微信] 我给林微发了条微信：[照片：阳台边刚浇过水的绿萝]')
  assert.deepEqual(parsePlayerPhoneInput(pOnly.mainChatText), {
    type: 'wechat',
    text: '',
    photo: '阳台边刚浇过水的绿萝',
    mainChatText: pOnly.mainChatText,
  })

  // 4. 朋友圈配图（林微 post + 玩家 post）
  const linweiMom = applyLinweiMomentTool(
    init,
    {
      action: 'post',
      text: '傍晚的橘色晚霞落进客厅里了。',
      photo: '客厅窗帘被晚风吹起一角，橘色霞光铺满木地板和画架角落',
      location: '客厅画架',
    },
    awakeCtx,
  )
  assert.equal(linweiMom.ok, true)
  assert.equal(linweiMom.moment.photo, '客厅窗帘被晚风吹起一角，橘色霞光铺满木地板和画架角落')

  const playerMom = applyPlayerMomentAction(
    linweiMom.state,
    {
      action: 'post',
      text: '今晚自己下厨',
      photo: '开放厨房灶台上咕嘟冒泡的番茄牛腩锅',
      location: '开放厨房',
      syncToChat: true,
    },
    awakeCtx,
  )
  assert.equal(playerMom.ok, true)
  assert.equal(playerMom.moment.photo, '开放厨房灶台上咕嘟冒泡的番茄牛腩锅')
  assert.equal(
    playerMom.mainChatText,
    '[手机朋友圈] 我发了条新朋友圈：[照片：开放厨房灶台上咕嘟冒泡的番茄牛腩锅] 「今晚自己下厨」（定位：开放厨房）',
  )
  assert.deepEqual(parsePlayerPhoneInput(playerMom.mainChatText), {
    type: 'moment-post',
    text: '今晚自己下厨',
    photo: '开放厨房灶台上咕嘟冒泡的番茄牛腩锅',
    location: '开放厨房',
    mainChatText: playerMom.mainChatText,
  })

  // 5. buildPhoneTurnReminder 包含 photo 引导、自动内嵌提示（无引用块复述）与未读照片提醒
  const wechatReminder = buildPhoneTurnReminder(pCombo.state, awakeCtx, pCombo.mainChatText, 2)
  assert.ok(wechatReminder.includes('photo'), '微信互动提示应引导可选 photo 参数')
  assert.ok(wechatReminder.includes('拍立得照片'), '微信互动提示应说明拍立得照片自动内嵌渲染')
  assert.equal(
    wechatReminder.includes('> **林微**（微信 · 照片）'),
    false,
    '微信互动提示不应再要求模型手写照片 Markdown 引用块格式',
  )
  assert.ok(wechatReminder.includes('[照片：餐桌上刚端上来的番茄牛腩面]'), '未读提醒应清晰带上玩家发来的照片描述')

  const momentReminder = buildPhoneTurnReminder(playerMom.state, awakeCtx, playerMom.mainChatText, 2)
  assert.ok(momentReminder.includes('photo'), '朋友圈互动提示应引导可选 photo 参数')
  assert.ok(momentReminder.includes('[照片：开放厨房灶台上咕嘟冒泡的番茄牛腩锅]'))

  // 6. 宿主 RPC + 工具 schema + saveTurnData 持久化与重生成对齐
  const gameId = 'game_photo_regen_01'
  const baseStat = {
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:30', 主角位置: '开放厨房', 林微位置: '客厅画架' },
      日程: { 林微在场状态: '各自独处' },
    }),
  }
  const turnDataStore = new Map()
  const turnKeys = new Map([[1, 'v1']])
  const turnVars = new Map([[1, baseStat]])
  let gameDataStore = null
  let currentTurn = 1
  let generating = false
  let settled = true

  function mountPhotoHost() {
    const tools = new Map()
    const handles = new Map()
    const sections = []
    const settledHandlers = []
    const timelineHandlers = []
    const tavern = {
      registerMvuController() {},
      registerWorldbookGate() {},
      registerTool(def) { tools.set(def.name, def) },
      turnSection(def) { sections.push(def) },
      handle(name, fn) { handles.set(name, fn) },
      on(ev, fn) { if (ev === 'turn-settled') settledHandlers.push(fn) },
      onTimelineChanged(fn) { timelineHandlers.push(fn) },
      onGameRemoved() {},
      onTurnSettled(fn) { settledHandlers.push(fn) },
      async publishState() {},
      async getTurnState() {
        return { turn: currentTurn, textVersion: turnKeys.get(currentTurn) ?? null, generating, settling: false, settled }
      },
      async getTurn({ turn }) { return { turn, variables: turnVars.get(turn) || baseStat } },
      async readGameData() { return gameDataStore ? structuredClone(gameDataStore) : null },
      async saveGameData({ data }) { gameDataStore = structuredClone(data) },
      async saveTurnData({ turn, textVersion, data }) {
        const key = textVersion || turnKeys.get(turn)
        turnDataStore.set(`${turn}:${key}`, { turn, textVersion: key, data: structuredClone(data) })
        return { turn, textVersion: key }
      },
      async readTurnData({ turn }) {
        const key = turnKeys.get(turn)
        const rec = turnDataStore.get(`${turn}:${key}`)
        return rec ? structuredClone(rec) : null
      },
    }
    linweiPlugin.apply({ tavern })
    return { tools, handles, sections, settledHandlers, timelineHandlers }
  }

  const inst = mountPhotoHost()
  // 工具 schema 校验：phone_wechat 不再强制 text，包含 photo；phone_moment 包含 photo
  const wxSchema = inst.tools.get('phone_wechat').parameters
  assert.ok(wxSchema.properties.photo, 'phone_wechat schema 应包含 photo 属性')
  assert.equal(Array.isArray(wxSchema.required) && wxSchema.required.includes('text'), false, 'phone_wechat 应允许只发照片不填 text')
  assert.ok(inst.tools.get('phone_moment').parameters.properties.photo, 'phone_moment schema 应包含 photo 属性')

  // Turn 1 结算为基线
  for (const fn of inst.settledHandlers) await fn({ gameId, turn: 1, textVersion: 'v1', variables: baseStat })

  // Turn 2 版本 A：玩家 RPC 发图文照片 → 林微回纯照片 → 结算 (2, hashA)
  const rpcSent = await inst.handles.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '快趁热吃',
    photo: '餐桌上刚端上来的番茄牛腩面',
  })
  assert.equal(rpcSent.ok, true)
  assert.equal(rpcSent.mainChatText, '[手机微信] 我给林微发了条微信：[照片：餐桌上刚端上来的番茄牛腩面] 快趁热吃')

  currentTurn = 2
  turnKeys.set(2, 'v2_placeholder_A')
  turnVars.set(2, baseStat)
  generating = true
  settled = false

  await inst.sections[0].text({ gameId, turn: 2, input: rpcSent.mainChatText })
  const toolResA = JSON.parse(
    await inst.tools.get('phone_wechat').execute(
      { photo: '画架旁刚放下炭笔的手和半幅线稿' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(toolResA.ok, true)

  generating = false
  settled = true
  turnKeys.set(2, 'hashA')
  for (const fn of inst.settledHandlers) await fn({ gameId, turn: 2, textVersion: 'hashA', variables: baseStat })

  // 重生成 Turn 2 版本 B：林微改为发图文照片 → 结算 (2, hashB)
  turnKeys.set(2, 'v2_placeholder_B')
  generating = true
  settled = false
  await inst.sections[0].text({ gameId, turn: 2, input: rpcSent.mainChatText })
  const toolResB = JSON.parse(
    await inst.tools.get('phone_wechat').execute(
      { text: '来啦来啦！', photo: '已经收好画笔准备起身的客厅一角' },
      { agent: { session: { id: gameId } } },
    ),
  )
  assert.equal(toolResB.ok, true)

  generating = false
  settled = true
  turnKeys.set(2, 'hashB')
  for (const fn of inst.settledHandlers) await fn({ gameId, turn: 2, textVersion: 'hashB', variables: baseStat })

  // 冷重启读版本 B，再切回版本 A 校验 photo 字段精准对齐
  const inst2 = mountPhotoHost()
  const stateB = await inst2.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateB.phone.messages.map(m => ({ sender: m.sender, text: m.text, photo: m.photo })),
    [
      { sender: 'chenyan', text: '快趁热吃', photo: '餐桌上刚端上来的番茄牛腩面' },
      { sender: 'linwei', text: '来啦来啦！', photo: '已经收好画笔准备起身的客厅一角' },
    ],
  )

  turnKeys.set(2, 'hashA')
  const stateA = await inst2.handles.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.deepEqual(
    stateA.phone.messages.map(m => ({ sender: m.sender, text: m.text, photo: m.photo })),
    [
      { sender: 'chenyan', text: '快趁热吃', photo: '餐桌上刚端上来的番茄牛腩面' },
      { sender: 'linwei', text: '', photo: '画架旁刚放下炭笔的手和半幅线稿' },
    ],
    '切回版本 A 必须精准还原纯照片消息与玩家图文照片',
  )

  // 7. 手机相册（照片库）随手拍 phone:album-snap、去重沉淀、选图发微信/朋友圈与重生成 (turn, textVersion) 对齐
  assert.ok(init.album.length >= 2, '开局相册应预置贴合初见氛围的初始照片')
  const snapPure = applyPlayerAlbumSnap(init, { caption: '阳台上刚落下的夕阳余晖' }, awakeCtx)
  assert.equal(snapPure.ok, true)
  assert.equal(snapPure.duplicated, false)
  assert.equal(snapPure.triggerMainChat, false)
  assert.equal(snapPure.photo.time, '第2天 18:20')
  assert.equal(snapPure.photo.location, '开放厨房')
  assert.equal(snapPure.photo.source, 'player')
  assert.equal(snapPure.state.album[0].caption, '阳台上刚落下的夕阳余晖')
  // 同 caption 重复入库去重不堆积
  const snapDup = applyPlayerAlbumSnap(snapPure.state, { caption: '阳台上刚落下的夕阳余晖' }, awakeCtx)
  assert.equal(snapDup.ok, true)
  assert.equal(snapDup.duplicated, true)
  assert.equal(snapDup.state.album.length, snapPure.state.album.length)

  // 宿主 RPC phone:album-snap（0 Token 持久化）+ 从相册选图发微信/朋友圈 + 重生成与切版本严格对齐 album
  const albumGameId = 'game_album_timeline_01'
  currentTurn = 1
  turnKeys.set(1, 'a_v1')
  turnVars.set(1, baseStat)
  generating = false
  settled = true
  gameDataStore = null
  turnDataStore.clear()

  const instAlbum = mountPhotoHost()
  for (const fn of instAlbum.settledHandlers) await fn({ gameId: albumGameId, turn: 1, textVersion: 'a_v1', variables: baseStat })

  // Turn 1 上 0 Token 随手拍存入相册
  const snapped = await instAlbum.handles.get('linwei-mvu-controller/phone:album-snap')({
    gameId: albumGameId,
    caption: '厨房案板上切好的番茄与炖锅热气',
  })
  assert.equal(snapped.ok, true)
  assert.equal(snapped.photo.time, '第2天 18:30')
  assert.equal(snapped.photo.location, '开放厨房')
  assert.equal(snapped.photo.source, 'player')
  assert.ok(snapped.phone.album.some(p => p.caption === '厨房案板上切好的番茄与炖锅热气'))

  // 从相册选图发朋友圈（同步主对话，且不重复堆积相册）
  const albumLenBeforeMoment = snapped.phone.album.length
  const momFromAlbum = await instAlbum.handles.get('linwei-mvu-controller/phone:moment-post')({
    gameId: albumGameId,
    text: '今晚炖番茄牛腩',
    photo: snapped.photo.caption,
    location: snapped.photo.location,
    syncToChat: true,
  })
  assert.equal(momFromAlbum.ok, true)
  assert.equal(momFromAlbum.phone.album.length, albumLenBeforeMoment, '从相册选图发朋友圈时按 caption 去重不应重复堆积')
  assert.ok(momFromAlbum.mainChatText.includes('[照片：厨房案板上切好的番茄与炖锅热气]'))

  // Turn 2 版本 A：林微在朋友圈/微信中回复并附带一张新照片 → 自动沉淀进版本 A 的 album
  currentTurn = 2
  turnKeys.set(2, 'a_v2_ph_A')
  turnVars.set(2, baseStat)
  generating = true
  settled = false
  await instAlbum.sections[0].text({ gameId: albumGameId, turn: 2, input: momFromAlbum.mainChatText })
  await instAlbum.tools.get('phone_wechat').execute(
    { text: '好香呀', photo: '画架边刚收起的调色盘与沾着颜料的指尖' },
    { agent: { session: { id: albumGameId } } },
  )
  generating = false
  settled = true
  turnKeys.set(2, 'a_hashA')
  for (const fn of instAlbum.settledHandlers) await fn({ gameId: albumGameId, turn: 2, textVersion: 'a_hashA', variables: baseStat })

  // 重生成 Turn 2 版本 B：林微发另一张照片 → 结算 (2, a_hashB)
  turnKeys.set(2, 'a_v2_ph_B')
  generating = true
  settled = false
  await instAlbum.sections[0].text({ gameId: albumGameId, turn: 2, input: momFromAlbum.mainChatText })
  await instAlbum.tools.get('phone_wechat').execute(
    { photo: '客厅落地窗外刚亮起的街灯' },
    { agent: { session: { id: albumGameId } } },
  )
  generating = false
  settled = true
  turnKeys.set(2, 'a_hashB')
  for (const fn of instAlbum.settledHandlers) await fn({ gameId: albumGameId, turn: 2, textVersion: 'a_hashB', variables: baseStat })

  const instAlbumReload = mountPhotoHost()
  const albumB = (await instAlbumReload.handles.get('linwei-mvu-controller/phone:state')({ gameId: albumGameId })).phone.album.map(p => p.caption)
  assert.ok(albumB.includes('厨房案板上切好的番茄与炖锅热气'))
  assert.ok(albumB.includes('客厅落地窗外刚亮起的街灯'))
  assert.equal(albumB.includes('画架边刚收起的调色盘与沾着颜料的指尖'), false, '版本 B 的相册不得残留版本 A 的林微照片')

  // 切回版本 A：相册精准还原版本 A 的林微照片，不见版本 B 的照片
  turnKeys.set(2, 'a_hashA')
  const albumA = (await instAlbumReload.handles.get('linwei-mvu-controller/phone:state')({ gameId: albumGameId })).phone.album.map(p => p.caption)
  assert.ok(albumA.includes('厨房案板上切好的番茄与炖锅热气'))
  assert.ok(albumA.includes('画架边刚收起的调色盘与沾着颜料的指尖'))
  assert.equal(albumA.includes('客厅落地窗外刚亮起的街灯'), false, '切回版本 A 后相册必须精准对齐版本 A')

  // 8. client.js 语法、ModuleLoader 与拍立得照片卡 / 仿微信「+」抽屉 / 相册类名校验
  const clientCode = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  let loadedModule = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(spec) {
          loadedModule = spec.factory(name => {
            if (name === 'react') {
              return {
                Fragment: Symbol('Fragment'),
                createElement: (type, props, ...children) => ({ type, props, children }),
                useState: v => [v, () => {}],
                useEffect: () => {},
                useRef: v => ({ current: v }),
              }
            }
            throw new Error(`unexpected require: ${name}`)
          })
        },
      },
    },
    document: undefined,
  }
  vm.runInNewContext(clientCode, sandbox, { filename: 'mvu-plugin/client.js' })
  assert.ok(loadedModule?.__test?.PolaroidPhotoCard, 'client.js 应导出 PolaroidPhotoCard 照片卡组件')
  const css = loadedModule.__test.UNIFIED_CSS
  for (const cls of [
    '.lw-polaroid',
    '.lw-polaroid-frame',
    '.lw-polaroid-desc',
    '.lw-plus-btn',
    '.lw-plus-drawer',
    '.lw-plus-tile',
    '.lw-album-grid',
    '.lw-album-item',
    '.lw-photo-input',
  ]) {
    assert.ok(css.includes(cls), `UNIFIED_CSS 应包含拍立得/微信「+」抽屉/相册样式类 ${cls}`)
  }
  const renderedCard = loadedModule.__test.PolaroidPhotoCard({
    photo: '客厅落地窗边刚勾完线的插画稿',
    gameTime: '第2天 18:30',
    location: '客厅画架',
    variant: 'moment',
  })
  assert.equal(renderedCard.props.className, 'lw-polaroid')
})

test('随身手机微信候选项：phone:candidates 透传微信 guidance + transient:true、清洗前缀、失败兜底、candidateSection 与 client.js 胶囊校验', async () => {
  // 1. 纯清洗逻辑校验：剥离 [手机微信] / 动作旁白 / 引号并去重
  assert.equal(sanitizeWechatCandidateText('[手机微信] “晚饭想吃番茄牛腩面吗？”'), '晚饭想吃番茄牛腩面吗？')
  assert.equal(sanitizeWechatCandidateText('我拿起手机发微信：「刚到楼下，马上上来～」'), '刚到楼下，马上上来～')
  assert.equal(sanitizeWechatCandidateText('（低头打字）给林微发微信：今天画得顺不顺？'), '今天画得顺不顺？')
  const cleanedList = sanitizeWechatCandidates([
    { text: '[手机微信] 「刚下班，要不要顺路买杯热拿铁？」', routeTag: '温和关心' },
    { text: '“刚下班，要不要顺路买杯热拿铁？”', label: '重复项应去重' },
    { text: '我低头回消息：你这构图有点东西啊，晚上回来给我看看', label: '轻巧调侃' },
    { text: '   ' },
    { text: '【手机微信】七点左右到家，顺便去超市买点水果🍓' },
  ], 3)
  assert.equal(cleanedList.length, 3)
  assert.deepEqual(cleanedList[0], { text: '刚下班，要不要顺路买杯热拿铁？', label: '温和关心' })
  assert.deepEqual(cleanedList[1], { text: '你这构图有点东西啊，晚上回来给我看看', label: '轻巧调侃' })
  assert.deepEqual(cleanedList[2], { text: '七点左右到家，顺便去超市买点水果🍓' })

  // 2. guidance 与 candidateSection 纯函数校验
  const emptyState = createInitialPhoneState()
  const bathCtx = extractLinweiPhoneContext({
    时空: { 累计天数: 2, 星期: '周二', 当前时间: '21:15', 主角位置: '客厅沙发', 林微位置: '卫生间' },
    日程: { 林微在场状态: '洗浴中' },
  })
  assert.equal(buildPhoneCandidateSection(emptyState, bathCtx), '', '无微信记录时 candidateSection 应返回空字符串（0 Token）')

  let st = createInitialPhoneState()
  const awakeCtx = extractLinweiPhoneContext({
    时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:20', 主角位置: '公司楼下', 林微位置: '客厅画架', 是否同处一室: false },
    日程: { 林微在场状态: '各自独处' },
  })
  st = applyLinweiWechatTool(st, {
    text: '刚收完画笔，你什么时候回来呀',
    photo: '客厅画架上刚铺完底色的晚霞插画',
  }, awakeCtx, { markProactive: true, proactiveTurn: 3 }).state
  st = applyPlayerWechatMessage(st, { text: '刚出地铁口，大概二十分钟到' }, awakeCtx).state

  const guidance = buildWechatCandidateGuidance(st, bathCtx, 3)
  assert.ok(guidance.includes('手机微信'), 'guidance 应明确说明是手机微信场景')
  assert.ok(guidance.includes('[照片：客厅画架上刚铺完底色的晚霞插画]'), 'guidance 应包含照片描述')
  assert.ok(guidance.includes('洗浴中'), 'guidance 应包含林微在场状态')
  assert.ok(guidance.includes('3 条'), 'guidance 应包含目标生成条数')
  assert.ok(guidance.includes('[手机微信]'), 'guidance 应明确禁止输出 [手机微信] 前缀')

  const candSec = buildPhoneCandidateSection(st, awakeCtx)
  assert.ok(candSec.includes('近期微信参考'), '有微信记录时 candidateSection 应返回简洁摘要')
  assert.ok(candSec.includes('刚出地铁口'), 'candidateSection 应包含最新微信内容')

  // 3. 宿主集成：phone:candidates 透传 guidance + transient:true，且与 candidateSection 并发调用无死锁
  const gameDataStore = new Map()
  const turnDataStore = new Map()
  const handles = new Map()
  const candidateSections = new Map()
  const generateCalls = []
  let nextGenerateImpl = async params => {
    generateCalls.push(params)
    // 模拟宿主 generateCandidates 内部同步/异步触发 candidateSection，验证不会与 phone:candidates 锁死锁
    const sec = candidateSections.get('linwei-phone-recent')
    const secText = sec ? await sec.text({ gameId: params.gameId, turn: 2 }) : ''
    assert.ok(secText.includes('刚出地铁口'), 'generateCandidates 执行期间 candidateSection 应能正常读取手机状态不死锁')
    return {
      ok: true,
      transient: true,
      candidates: [
        { text: '[手机微信] 「洗完澡别着凉，吹干头发再回我」', routeTag: '温和关心' },
        { text: '“你这画进度挺快呀，今晚赏脸让我看看？”', routeTag: '轻巧调侃' },
        { text: '我拿起手机发微信：顺路买了草莓，回客厅一起吃🍓', routeTag: '日常分享' },
      ],
    }
  }

  const makeHostCtx = (withGenerateCandidates = true) => {
    const localHandles = new Map()
    const localCandidateSections = new Map()
    const tavern = {
      registerMvuController() {},
      registerWorldbookGate() {},
      registerTool() {},
      turnSection() {},
      candidateSection(spec) {
        localCandidateSections.set(spec.name, spec)
      },
      on() {},
      onTimelineChanged() {},
      onGameRemoved() {},
      onTurnSettled() {},
      handle(name, fn) {
        localHandles.set(name, fn)
      },
      async getTurnState() {
        return { turn: 2, textVersion: 'v2' }
      },
      async getTurn({ turn }) {
        return {
          turn,
          textVersion: `v${turn}`,
          variables: {
            stat_data: {
              时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:25', 主角位置: '公司楼下', 林微位置: '客厅画架', 是否同处一室: false },
              日程: { 林微在场状态: '各自独处' },
            },
          },
        }
      },
      async readGameData({ gameId }) {
        return gameDataStore.get(gameId) ?? null
      },
      async saveGameData({ gameId, data }) {
        gameDataStore.set(gameId, structuredClone(data))
      },
      async readTurnData({ gameId, turn }) {
        return turnDataStore.get(`${gameId}:${turn}`) ?? null
      },
      async saveTurnData({ gameId, turn, textVersion, data }) {
        turnDataStore.set(`${gameId}:${turn}`, { turn, textVersion, data: structuredClone(data) })
        return { turn, textVersion }
      },
      async publishState() {},
      ...(withGenerateCandidates
        ? {
            async generateCandidates(params) {
              return nextGenerateImpl(params)
            },
          }
        : {}),
    }
    linweiPlugin.apply({ tavern })
    return { handles: localHandles, candidateSections: localCandidateSections }
  }

  const gameId = 'game-wechat-candidates'
  turnDataStore.set(`${gameId}:2`, { turn: 2, textVersion: 'v2', data: { phone: st } })
  const mounted = makeHostCtx(true)
  for (const [k, v] of mounted.handles) handles.set(k, v)
  for (const [k, v] of mounted.candidateSections) candidateSections.set(k, v)

  assert.ok(handles.has('linwei-mvu-controller/phone:candidates'), '应注册 phone:candidates handler')
  assert.ok(candidateSections.has('linwei-phone-recent'), '应注册 linwei-phone-recent candidateSection')

  const okRes = await handles.get('linwei-mvu-controller/phone:candidates')({ gameId, count: 3 })
  assert.equal(okRes.ok, true)
  assert.equal(okRes.candidates.length, 3)
  assert.equal(okRes.candidates[0].text, '洗完澡别着凉，吹干头发再回我')
  assert.equal(okRes.candidates[0].label, '温和关心')
  assert.equal(okRes.candidates[1].text, '你这画进度挺快呀，今晚赏脸让我看看？')
  assert.equal(okRes.candidates[2].text, '顺路买了草莓，回客厅一起吃🍓')
  assert.equal(generateCalls.length, 1)
  assert.equal(generateCalls[0].gameId, gameId)
  assert.equal(generateCalls[0].count, 3)
  assert.equal(generateCalls[0].transient, true)
  assert.ok(generateCalls[0].guidance.includes('手机微信'))
  assert.ok(generateCalls[0].guidance.includes('刚出地铁口'))

  // 4. 调用异常兜底：不崩溃，返回 { ok: false, error }
  nextGenerateImpl = async () => {
    throw new Error('模型暂时繁忙')
  }
  const errRes = await handles.get('linwei-mvu-controller/phone:candidates')({ gameId })
  assert.equal(errRes.ok, false)
  assert.ok(errRes.error.includes('模型暂时繁忙'))

  // 5. 空结果兜底
  nextGenerateImpl = async () => ({ ok: true, candidates: [{ text: '   ' }] })
  const emptyRes = await handles.get('linwei-mvu-controller/phone:candidates')({ gameId })
  assert.equal(emptyRes.ok, false)
  assert.ok(emptyRes.error.length > 0)

  // 6. 宿主不支持 generateCandidates 兜底
  const legacyMounted = makeHostCtx(false)
  const unsupportedRes = await legacyMounted.handles.get('linwei-mvu-controller/phone:candidates')({ gameId })
  assert.equal(unsupportedRes.ok, false)
  assert.ok(unsupportedRes.error.includes('不支持'))

  // 7. 无微信消息的新局：candidateSection 返回空字符串
  const emptySecText = await candidateSections.get('linwei-phone-recent').text({ gameId: 'game-no-wechat', turn: 1 })
  assert.equal(emptySecText, '')

  // 8. client.js 语法、候选项按钮 / 悬浮胶囊类名，以及跨重挂载缓存 & 生成/展开收起/重新生成状态机校验
  const clientCode = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  let loadedModule = null
  let hookStates = []
  let hookEffects = []
  let hookIdx = 0
  const resetHookInstance = () => {
    hookStates = []
    hookEffects = []
    hookIdx = 0
  }
  const renderComponent = (Comp, props) => {
    hookIdx = 0
    const pendingEffects = []
    const tree = Comp(props)
    for (const eff of pendingEffects) eff()
    return tree
  }
  const findNodes = (node, pred, out = []) => {
    if (!node || typeof node !== 'object') return out
    if (Array.isArray(node)) {
      for (const item of node) findNodes(item, pred, out)
      return out
    }
    if (pred(node)) out.push(node)
    if (node.children) findNodes(node.children, pred, out)
    return out
  }
  const nodeText = node => {
    if (node === null || node === undefined || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(nodeText).join('')
    if (typeof node === 'object' && node.children) return nodeText(node.children)
    return ''
  }

  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(spec) {
          loadedModule = spec.factory(name => {
            if (name === 'react') {
              return {
                Fragment: Symbol('Fragment'),
                createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
                useState(initial) {
                  const idx = hookIdx++
                  if (!(idx in hookStates)) {
                    hookStates[idx] = typeof initial === 'function' ? initial() : initial
                  }
                  const setter = next => {
                    hookStates[idx] = typeof next === 'function' ? next(hookStates[idx]) : next
                  }
                  return [hookStates[idx], setter]
                },
                useEffect(fn, deps) {
                  const idx = hookIdx++
                  const prev = hookEffects[idx]
                  const changed =
                    !prev ||
                    !Array.isArray(deps) ||
                    deps.length !== prev.deps.length ||
                    deps.some((d, i) => !Object.is(d, prev.deps[i]))
                  if (changed) {
                    hookEffects[idx] = { deps: Array.isArray(deps) ? deps.slice() : null }
                    fn()
                  }
                },
                useRef(initial) {
                  const idx = hookIdx++
                  if (!(idx in hookStates)) hookStates[idx] = { current: initial }
                  return hookStates[idx]
                },
              }
            }
            throw new Error(`unexpected require: ${name}`)
          })
        },
      },
    },
    document: undefined,
  }
  vm.runInNewContext(clientCode, sandbox, { filename: 'mvu-plugin/client.js' })
  assert.ok(loadedModule?.__test?.UNIFIED_CSS, 'client.js 应正常加载并导出 UNIFIED_CSS')
  assert.ok(clientCode.includes("'phone:candidates'"), 'client.js 应调用 phone:candidates RPC')
  assert.ok(clientCode.includes('✨ 生成候选项'), 'client.js 应包含「✨ 生成候选项」未生成态文案')
  assert.ok(clientCode.includes('✨ 候选项 ('), 'client.js 应包含已生成态「✨ 候选项 (N) ▾/▴」文案')
  assert.ok(clientCode.includes('↻ 重新生成'), 'client.js 应包含独立的「↻ 重新生成」按钮文案')
  assert.ok(clientCode.includes('✨ 生成中…'), 'client.js 应包含加载中文案')
  const css = loadedModule.__test.UNIFIED_CSS
  for (const cls of [
    '.lw-cand-trigger',
    '.lw-cand-panel',
    '.lw-cand-head',
    '.lw-cand-list',
    '.lw-cand-row',
    '.lw-cand-pill',
    '.lw-cand-label',
    '.lw-cand-text',
    '.lw-cand-send',
    '.lw-chat-textarea',
    '.lw-cmt-textarea',
  ]) {
    assert.ok(css.includes(cls), `UNIFIED_CSS 应包含微信候选项/多行输入框样式类 ${cls}`)
  }
  assert.ok(css.includes('.lw-composer { display: flex; align-items: flex-end;'), '.lw-composer 应使用 align-items: flex-end 底部对齐按钮')
  assert.ok(css.includes('resize: none;') && css.includes('max-height: 92px;') && css.includes('overflow-wrap: anywhere;'), '.lw-chat-textarea 应支持自动换行、禁止手动拖拽与最大高度限制')

  // 9. 交互与模块级缓存验证：生成 -> 收起/展开(0 RPC) -> 点选填入保留缓存 -> 切页卸载重挂载仍保留 -> 独立重新生成 -> 轮次/版本/消息变化自动失效
  const { SlenderPhone, clearWechatCandidateCache, syncTextareaHeight } = loadedModule.__test
  clearWechatCandidateCache()
  let rpcCount = 0
  let sendCount = 0
  let batchNo = 0
  const mockUi = {
    async callHost(action) {
      if (action === 'linwei-mvu-controller/phone:candidates') {
        rpcCount++
        batchNo++
        return {
          ok: true,
          candidates: [
            { text: `第${batchNo}批候选项A`, label: '温和关心' },
            { text: `第${batchNo}批候选项B`, label: '轻巧调侃' },
            { text: `第${batchNo}批候选项C`, label: '日常分享' },
          ],
        }
      }
      if (action === 'linwei-mvu-controller/phone:wechat-send') {
        sendCount++
        return { ok: true, phone: basePhoneProps.phone, context: basePhoneProps.context }
      }
      return { ok: true }
    },
  }
  const basePhoneProps = {
    ui: mockUi,
    gameId: 'g-cache-test',
    phone: { messages: [{ id: 'm1', sender: 'linwei', text: '在干嘛呀', gameTime: '第1天 18:00' }], moments: [], album: [], unreadFromLinwei: 0 },
    context: { day: 1, weekday: '周一', clock: '18:05', presence: '各自独处', unavailableReason: '' },
    isLatest: true,
    turn: 5,
    textVersion: 'v5a',
    onUpdate() {},
  }

  resetHookInstance()
  let tree = renderComponent(SlenderPhone, basePhoneProps)
  let trigger = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
  assert.equal(nodeText(trigger), '✨ 生成候选项', '未生成态应显示「✨ 生成候选项」')
  assert.equal(findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-panel')).length, 0)

  // 点击「✨ 生成候选项」：触发第 1 次 RPC 并自动展开
  await trigger.props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  assert.equal(rpcCount, 1, '首次点击「✨ 生成候选项」应发起 1 次 RPC')
  trigger = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
  assert.equal(nodeText(trigger), '✨ 候选项 (3) ▴', '生成后展开态应显示「✨ 候选项 (3) ▴」')
  let pills = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-pill'))
  assert.equal(pills.length, 3)

  // 再次点击主按钮：仅收起，绝不重新请求 RPC
  trigger.props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  assert.equal(rpcCount, 1, '收起候选项不得触发 RPC')
  trigger = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
  assert.equal(nodeText(trigger), '✨ 候选项 (3) ▾', '收起态应显示「✨ 候选项 (3) ▾」')
  assert.equal(findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-panel')).length, 0)

  // 再点主按钮：仅展开，绝不重新请求 RPC
  trigger.props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  assert.equal(rpcCount, 1, '再次展开候选项不得触发 RPC')
  pills = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-pill'))
  assert.equal(pills.length, 3)

  // 点选第 2 条候选项：填入多行 textarea 输入框并收起，但依然保留 3 条缓存
  pills[1].props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  const inputNode = findNodes(tree, n => n.type === 'textarea' && String(n.props?.className || '').includes('lw-chat-textarea'))[0]
  assert.ok(inputNode, '微信输入框应渲染为自动换行 textarea.lw-chat-textarea')
  assert.equal(inputNode.props.rows, 1, '微信 textarea 初始应为 rows=1')
  assert.equal(inputNode.props.value, '第1批候选项B', '点选胶囊应把文案填入微信 textarea 输入框')

  // 键盘交互：Shift+Enter 与 IME 组合态不发送，纯 Enter 才发送
  let prevented = false
  inputNode.props.onKeyDown({ key: 'Enter', shiftKey: true, isComposing: false, preventDefault() { prevented = true } })
  assert.equal(prevented, false, 'Shift+Enter 应保留换行而不触发发送')
  assert.equal(sendCount, 0)
  inputNode.props.onKeyDown({ key: 'Enter', shiftKey: false, isComposing: true, preventDefault() { prevented = true } })
  assert.equal(prevented, false, 'IME 组合态按 Enter 不应触发发送')
  assert.equal(sendCount, 0)

  // 自适应高度函数校验：单行 -> 多行 -> 超过 maxHeight 开启 overflow-y:auto -> 清空恢复单行
  const fakeTextarea = { style: { height: '', overflowY: '' }, scrollHeight: 30 }
  syncTextareaHeight(fakeTextarea, 92)
  assert.equal(fakeTextarea.style.height, '30px')
  assert.equal(fakeTextarea.style.overflowY, 'hidden')
  fakeTextarea.scrollHeight = 68
  syncTextareaHeight(fakeTextarea, 92)
  assert.equal(fakeTextarea.style.height, '68px')
  assert.equal(fakeTextarea.style.overflowY, 'hidden')
  fakeTextarea.scrollHeight = 148
  syncTextareaHeight(fakeTextarea, 92)
  assert.equal(fakeTextarea.style.height, '92px')
  assert.equal(fakeTextarea.style.overflowY, 'auto')
  fakeTextarea.scrollHeight = 30
  syncTextareaHeight(fakeTextarea, 92)
  assert.equal(fakeTextarea.style.height, '30px')
  assert.equal(fakeTextarea.style.overflowY, 'hidden')

  trigger = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
  assert.equal(nodeText(trigger), '✨ 候选项 (3) ▾', '点选填入收起后仍保留缓存的 3 条候选项')

  // 模拟切去「概览 / 朋友圈」导致 SlenderPhone 卸载后重新挂载：已生成的 3 条候选项完好保留
  resetHookInstance()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  assert.equal(rpcCount, 1, '切页重挂载不应重新请求 RPC')
  trigger = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
  assert.equal(nodeText(trigger), '✨ 候选项 (3) ▾', '重挂载后应直接恢复已生成的 3 条候选项状态')
  trigger.props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  pills = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-pill'))
  assert.equal(pills.length, 3, '重挂载后点击展开应立即看到原 3 条胶囊')
  assert.ok(String(pills[1].props.className).includes('is-selected'), '重挂载后仍保留上次点选的高亮态')

  // 点击面板内独立的「↻ 重新生成」：才发起第 2 次 RPC 换一批
  const regenBtn = findNodes(tree, n => n.type === 'button' && nodeText(n) === '↻ 重新生成')[0]
  assert.ok(regenBtn, '展开面板顶部应有独立的「↻ 重新生成」按钮')
  await regenBtn.props.onClick()
  tree = renderComponent(SlenderPhone, basePhoneProps)
  assert.equal(rpcCount, 2, '只有点击「↻ 重新生成」才应再次调用 phone:candidates')
  pills = findNodes(tree, n => String(n.props?.className || '').includes('lw-cand-pill'))
  assert.ok(nodeText(pills[0]).includes('第2批候选项A'), '重新生成后应展示新一批候选项')

  // 对话进入下一轮 / textVersion 变化 / 新微信到来时自动失效回退「✨ 生成候选项」
  for (const nextProps of [
    { ...basePhoneProps, turn: 6 },
    { ...basePhoneProps, textVersion: 'v5b' },
    {
      ...basePhoneProps,
      phone: {
        ...basePhoneProps.phone,
        messages: [...basePhoneProps.phone.messages, { id: 'm2', sender: 'chenyan', text: '马上回', gameTime: '第1天 18:06' }],
      },
    },
  ]) {
    resetHookInstance()
    const invalidatedTree = renderComponent(SlenderPhone, nextProps)
    const invalidatedTrigger = findNodes(invalidatedTree, n => String(n.props?.className || '').includes('lw-cand-trigger'))[0]
    assert.equal(nodeText(invalidatedTrigger), '✨ 生成候选项', '轮次/版本/消息数变化后旧缓存应自动失效并回到未生成态')
  }
})

test('随身手机就地内嵌卡片：开头/中段锚点、流式 publishStreamingMedia → 结算 attach 接管、重生成/回退清理与 client.js registerMediaRenderer 校验', async () => {
  // 1. 纯锚点构造：空前缀 → 开头锚点 { para: 0, end: 0 }；非空前缀 → 末段稳健尾句锚点
  assert.deepEqual(buildInlineAnchorFromPrefix(''), { anchor: '', anchorPoint: { para: 0, end: 0 } })
  assert.deepEqual(buildInlineAnchorFromPrefix('   \n\t '), { anchor: '', anchorPoint: { para: 0, end: 0 } })
  assert.deepEqual(buildInlineAnchorFromPrefix('林微点开手机屏幕，指尖轻点了几下。'), {
    anchor: '林微点开手机屏幕，指尖轻点了几下。',
    anchorPoint: { para: 1 },
  })
  assert.deepEqual(
    buildInlineAnchorFromPrefix('第一段午后阳光洒在画纸上。\n\n发完第一条，她顿了顿又补了一句。'),
    {
      anchor: '发完第一条，她顿了顿又补了一句。',
      anchorPoint: { para: 2 },
    },
  )
  const longPara = '窗外的梧桐叶被晚风吹得沙沙作响，'.repeat(8) + '她低头把最后几个字发了出去。'
  const longAnchor = buildInlineAnchorFromPrefix(longPara)
  assert.equal(longAnchor.anchorPoint.para, 1)
  assert.ok(longAnchor.anchor.length <= 80 && longAnchor.anchor.includes('她低头把最后几个字发了出去。'))

  // 2. 宿主集成：getReplyPrefix → publishStreamingMedia → onTurnSettled → attach 持久化接管 & 重生成/回退清理
  const gameId = 'game_inline_media_01'
  const baseStat = {
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 星期: '周一', 当前时间: '14:50', 主角位置: '公司', 林微位置: '街角咖啡馆' },
      日程: { 林微在场状态: '各自独处' },
    }),
  }
  const tools = new Map()
  const handlers = new Map()
  const events = new Map()
  let turnSectionFn = null
  let onTurnSettledFn = null
  const turnDataByVersion = new Map()
  let gameDataStore = null
  let currentTurn = 1
  let currentTextVersion = 'v0'
  let generating = false
  let settled = true
  let livePrefix = ''
  const streamingCalls = []
  const clearCalls = []
  const attachedCalls = []

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(def) {
      tools.set(def.name, def)
    },
    handle(name, fn) {
      handlers.set(name, fn)
    },
    turnSection(def) {
      if (def.name === 'linwei-phone-inbox') turnSectionFn = def.text
    },
    on(event, fn) {
      events.set(event, fn)
    },
    onTurnSettled(fn) {
      const prev = onTurnSettledFn
      onTurnSettledFn = prev ? async p => { await prev(p); await fn(p) } : fn
    },
    async getTurnState() {
      return { turn: currentTurn, textVersion: currentTextVersion, generating, settling: false, settled }
    },
    async getTurn() {
      return { turn: currentTurn, variables: baseStat }
    },
    async readGameData() {
      return gameDataStore ? structuredClone(gameDataStore) : null
    },
    async saveGameData({ data }) {
      gameDataStore = structuredClone(data)
    },
    async readTurnData({ turn }) {
      return turnDataByVersion.get(`${turn}:${currentTextVersion}`) || null
    },
    async saveTurnData({ turn, textVersion, data }) {
      const ver = textVersion || currentTextVersion
      const rec = { turn, textVersion: ver, data: structuredClone(data) }
      turnDataByVersion.set(`${turn}:${ver}`, rec)
      return rec
    },
    async publishState() {},
    async getReplyPrefix() {
      return livePrefix
    },
    async publishStreamingMedia({ gameId: gid, turn, item }) {
      streamingCalls.push({ gameId: gid, turn, item: structuredClone(item) })
      return { id: `stream:${streamingCalls.length}`, turn, item }
    },
    async clearStreamingMedia({ gameId: gid, turn }) {
      clearCalls.push({ gameId: gid, turn })
      return { removed: 1 }
    },
    async attach({ gameId: gid, turn, textVersion, item }) {
      attachedCalls.push({ gameId: gid, turn, textVersion, item: structuredClone(item) })
      return { id: `media:${attachedCalls.length}` }
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })
  const wechatTool = tools.get('phone_wechat')
  const momentTool = tools.get('phone_moment')
  assert.ok(wechatTool.instruction.includes('严禁在正文里手写复述微信原文'))
  assert.ok(momentTool.instruction.includes('严禁在正文里手写复述朋友圈内容'))

  // 玩家发微信触发 Turn 2
  const sendRes = await handlers.get('linwei-mvu-controller/phone:wechat-send')({
    gameId,
    text: '有空教教我，晚上要顺路带点什么吗',
  })
  assert.equal(sendRes.ok, true)

  // Turn 2 开始生成
  currentTurn = 2
  currentTextVersion = 'v2a'
  generating = true
  settled = false
  const turnPrompt = await turnSectionFn({ gameId, turn: 2, input: sendRes.mainChatText })
  assert.ok(turnPrompt.includes('严禁在正文里手写复述'))
  assert.equal(turnPrompt.includes('> **林微**（微信）'), false)
  assert.equal(clearCalls.length, 1, 'turnSection 应先清理可能残留的流式卡片')

  // Step 1 开头无前缀文本直接调 phone_wechat → 锚点应为 { para: 0, end: 0 }
  livePrefix = ''
  const w1 = JSON.parse(await wechatTool.execute({ text: '教我画画呀？行啊 😄' }, { gameId }))
  assert.equal(w1.ok, true)
  assert.equal(streamingCalls.length, 1)
  assert.equal(streamingCalls[0].item.kind, PHONE_MEDIA_WECHAT_KIND)
  assert.deepEqual(streamingCalls[0].item.anchorPoint, { para: 0, end: 0 })
  assert.equal(streamingCalls[0].item.anchor, '')

  // Step 2 写了一句动作再调 phone_wechat（带拍立得照片）+ phone_moment（发动态）→ 中段锚点
  livePrefix = '发完第一条，她顿了顿，顺手拍下窗边的速写本。'
  const w2 = JSON.parse(
    await wechatTool.execute(
      { text: '顺路帮我带瓶常温矿泉水就好', photo: '咖啡馆木桌上摊开的旧窗速写本与半杯拿铁' },
      { gameId },
    ),
  )
  assert.equal(w2.ok, true)
  const m1 = JSON.parse(
    await momentTool.execute(
      { action: 'post', text: '午后写生收工', photo: '阳光斜照在街角咖啡馆的木窗框上', location: '街角咖啡馆' },
      { gameId },
    ),
  )
  assert.equal(m1.ok, true)
  assert.equal(streamingCalls.length, 3)
  assert.equal(streamingCalls[1].item.anchor, '发完第一条，她顿了顿，顺手拍下窗边的速写本。')
  assert.deepEqual(streamingCalls[1].item.anchorPoint, { para: 1 })
  assert.equal(streamingCalls[1].item.data.photo, '咖啡馆木桌上摊开的旧窗速写本与半杯拿铁')
  assert.equal(streamingCalls[2].item.kind, PHONE_MEDIA_MOMENT_KIND)
  assert.equal(streamingCalls[2].item.data.action, 'post')
  assert.equal(streamingCalls[2].item.data.location, '街角咖啡馆')

  // Turn 2 结算：按顺序 attach 全部 3 条卡片并严格绑定 (turn=2, textVersion='v2a')
  generating = false
  settled = true
  await onTurnSettledFn({ gameId, turn: 2, textVersion: 'v2a', variables: baseStat })
  assert.equal(attachedCalls.length, 3)
  assert.deepEqual(
    attachedCalls.map(c => ({ turn: c.turn, ver: c.textVersion, kind: c.item.kind, para: c.item.anchorPoint.para })),
    [
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_WECHAT_KIND, para: 0 },
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_WECHAT_KIND, para: 1 },
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_MOMENT_KIND, para: 1 },
    ],
  )

  // 重生成 Turn 2（版本 v2b，分支 B 不调任何工具）：不应重复 attach，且安全清理流式媒体
  currentTextVersion = 'v2b'
  generating = true
  settled = false
  await turnSectionFn({ gameId, turn: 2, input: sendRes.mainChatText })
  generating = false
  settled = true
  await onTurnSettledFn({ gameId, turn: 2, textVersion: 'v2b', variables: baseStat })
  assert.equal(attachedCalls.length, 3, '重生成无工具调用版本绝不应重复 attach 旧版本卡片')
  assert.ok(clearCalls.length >= 3, '重生成无卡片结算应调用 clearStreamingMedia 安全兜底')

  // 时间线回退：清理流式媒体
  const clearBeforeRewind = clearCalls.length
  events.get('story-rewound')({ gameId })
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(clearCalls.length, clearBeforeRewind + 1, 'story-rewound 应清理残留流式媒体')

  // 3. client.js registerMediaRenderer 注册与纯文字内嵌卡片渲染校验
  const clientCode = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  let loadedDef = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(def) {
          loadedDef = def
        },
      },
    },
  }
  vm.runInNewContext(clientCode, sandbox)
  const fakeReact = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat() }
    },
    useState(init) {
      return [typeof init === 'function' ? init() : init, () => {}]
    },
    useEffect() {},
    useRef(init) {
      return { current: init }
    },
  }
  const mod = loadedDef.factory(() => fakeReact)
  const registeredMedia = new Map()
  mod.apply({
    tavernUi: {
      registerStatusSection() {},
      registerMediaRenderer(kind, render) {
        registeredMedia.set(kind, render)
      },
    },
  })
  assert.ok(registeredMedia.has(PHONE_MEDIA_WECHAT_KIND), 'client.js 应注册微信内嵌媒体渲染器')
  assert.ok(registeredMedia.has(PHONE_MEDIA_MOMENT_KIND), 'client.js 应注册朋友圈内嵌媒体渲染器')

  const collectText = node => {
    if (node === null || node === undefined || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(collectText).join(' ')
    if (typeof node.type === 'function') return collectText(node.type(node.props))
    return collectText(node.children)
  }

  const wechatEl = registeredMedia.get(PHONE_MEDIA_WECHAT_KIND)({
    item: buildWechatMediaItem(
      {
        id: 'm_inline_1',
        text: '顺路帮我带瓶常温矿泉水就好',
        photo: '咖啡馆木桌上摊开的旧窗速写本',
        emoji: '😄',
        gameTime: '第1天 14:50',
      },
      { anchor: '', anchorPoint: { para: 0, end: 0 } },
    ),
  })
  const wechatRenderedText = collectText(wechatEl)
  assert.ok(wechatRenderedText.includes('林微 · 微信'))
  assert.ok(wechatRenderedText.includes('第1天 14:50'))
  assert.ok(wechatRenderedText.includes('顺路帮我带瓶常温矿泉水就好 😄'))
  assert.ok(wechatRenderedText.includes('咖啡馆木桌上摊开的旧窗速写本'))

  const momentPostEl = registeredMedia.get(PHONE_MEDIA_MOMENT_KIND)({
    item: buildMomentMediaItem(
      {
        action: 'post',
        moment: {
          id: 'mom_1',
          text: '午后写生收工',
          photo: '阳光斜照在街角咖啡馆的木窗框上',
          location: '街角咖啡馆',
          gameTime: '第1天 14:52',
        },
      },
      {},
    ),
  })
  const momentPostText = collectText(momentPostEl)
  assert.ok(momentPostText.includes('林微 · 朋友圈'))
  assert.ok(momentPostText.includes('午后写生收工'))
  assert.ok(momentPostText.includes('阳光斜照在街角咖啡馆的木窗框上'))
  assert.ok(momentPostText.includes('街角咖啡馆'))

  const momentLikeEl = registeredMedia.get(PHONE_MEDIA_MOMENT_KIND)({
    item: buildMomentMediaItem(
      {
        action: 'like',
        moment: { id: 'mom_2', authorName: '陈言', text: '今天下班早', gameTime: '第1天 18:10' },
      },
      {},
    ),
  })
  assert.ok(collectText(momentLikeEl).includes('林微 · 朋友圈点赞'))
  assert.ok(collectText(momentLikeEl).includes('陈言'))

  assert.ok(mod.__test.UNIFIED_CSS.includes('.lw-inline-text') && mod.__test.UNIFIED_CSS.includes('overflow-wrap: anywhere'))
})

test('第 2 号备选开场白（午后手机开局）：alternate_greetings 结构、无微信引用污染、initvar 与 DAG/作息完全自洽', () => {
  const card = buildMvuCard()
  assert.ok(Array.isArray(card.data.alternate_greetings), 'alternate_greetings 应为数组')
  assert.equal(card.data.alternate_greetings.length, 1, '应新增 1 条第 2 号备选开场白')

  // 默认第 1 号开场白 100% 保持原样且不含 <initvar>
  assert.match(card.data.first_mes, /^正午的阳光洒在客厅布艺沙发上/)
  assert.doesNotMatch(card.data.first_mes, /<initvar>/i)

  const alt = card.data.alternate_greetings[0]
  assert.equal(alt, afternoonPhoneGreeting)
  assert.doesNotMatch(alt, />\s*\*\*林微（微信）\*\*[：:]/, '严禁在开场白正文写死微信引用块范例，避免诱导模型跳过工具调用')
  assert.doesNotMatch(afternoonPhoneGreetingBody, /林微（微信）|微信[：:]\s*[「“]/, '开场白正文不得出现手写微信对话范例')

  // 解析 <initvar> 块并验证与 afternoonPhoneInitialVariables 完全一致
  const initMatch = /<initvar>\s*([\s\S]*?)\s*<\/initvar>/i.exec(alt)
  assert.ok(initMatch, '第 2 号备选开场白末尾应附带 <initvar> 块供宿主原生初始化分处两地 MVU 状态')
  const parsedInit = JSON.parse(initMatch[1])
  assert.deepEqual(parsedInit, afternoonPhoneInitialVariables)
  assert.equal(parsedInit.时空.累计天数, 4)
  assert.equal(parsedInit.时空.星期, '周四')
  assert.equal(parsedInit.时空.当前时间, '14:30')
  assert.equal(parsedInit.时空.时段, '午后')
  assert.equal(parsedInit.时空.主角位置, '公司')
  assert.equal(parsedInit.时空.林微位置, '街角咖啡馆')
  assert.equal(parsedInit.时空.是否同处一室, false)
  assert.equal(parsedInit.日程.林微在场状态, '各自独处')
  assert.equal(parsedInit.关系.好感度, 22)
  assert.equal(parsedInit.关系.阶段索引, 1)
  assert.equal(parsedInit.关系.关系阶段, '陌生合租')
  assert.equal(parsedInit.系统门控.今日好感统计日, 4)
  assert.equal(parsedInit.$meta?.visibility?.['/系统门控'], 'unlisted', '完整保留 $meta.visibility')

  // 第 2 号开局第 1 轮回微信推进 +2 分钟后，林微仍应留在街角咖啡馆写生，不会因生理期被瞬移回卧室
  const turn1 = runControllerTurn({
    baseline: parsedInit,
    llmOperations: [],
    storyText: '林微靠在咖啡馆窗边回复了陈言的微信。',
  })
  assert.equal(turn1.state.时空.累计天数, 4)
  assert.equal(turn1.state.时空.当前时间, '14:32')
  assert.equal(turn1.state.时空.主角位置, '公司')
  assert.equal(turn1.state.时空.林微位置, '街角咖啡馆', '首轮回微信不应将林微从街角咖啡馆瞬移走')
  assert.equal(turn1.state.时空.是否同处一室, false)
  assert.equal(turn1.state.日程.林微在场状态, '各自独处')

  // detectLinweiOpeningPreset 精准区分第 1 号与第 2 号开场白
  assert.equal(detectLinweiOpeningPreset({ text: card.data.first_mes }), OPENING_PRESET_DEFAULT)
  assert.equal(detectLinweiOpeningPreset({ text: afternoonPhoneGreetingBody }), OPENING_PRESET_AFTERNOON_PHONE)
  assert.equal(detectLinweiOpeningPreset({ rawText: alt }), OPENING_PRESET_AFTERNOON_PHONE)
  assert.equal(detectLinweiOpeningPreset({ openingId: 'primary' }), OPENING_PRESET_DEFAULT)
  assert.equal(detectLinweiOpeningPreset({ openingId: 'alternate:0' }), OPENING_PRESET_AFTERNOON_PHONE)
  assert.equal(detectLinweiOpeningPreset({ greetingIndex: 0 }), OPENING_PRESET_DEFAULT)
  assert.equal(detectLinweiOpeningPreset({ greetingIndex: 1 }), OPENING_PRESET_AFTERNOON_PHONE)
  assert.equal(detectLinweiOpeningPreset({ statData: initialVariables }), OPENING_PRESET_DEFAULT)
  assert.equal(detectLinweiOpeningPreset({ statData: parsedInit }), OPENING_PRESET_AFTERNOON_PHONE)
  assert.deepEqual(
    buildAfternoonPhoneInitialVariables(initialVariables),
    afternoonPhoneInitialVariables,
  )
})

test('随身手机开场白自动对齐：第 1 号保持空微信原初始态，第 2 号自动预置分处两地上下文与咖啡馆速写微信，且支持第 0 轮切换与回退', async () => {
  const card = buildMvuCard()
  const handlers = new Map()
  const tools = new Map()
  let turnSectionEntry = null
  let timelineHandler = null
  let turnSettledHandler = null

  const gameId = 'game_opening_alignment'
  const turnStore = new Map() // `${turn}:${ver}` -> record
  let gameData = null
  let currentHead = { turn: 1, textVersion: 'open_v1', greeting: true, generating: false, settling: false, settled: true }
  let openingTurnSnapshot = {
    gameId,
    turn: 1,
    textVersion: 'open_v1',
    greeting: true,
    text: card.data.first_mes,
    rawText: card.data.first_mes,
    variables: { stat_data: structuredClone(initialVariables) },
  }
  const candidateCalls = []

  const tavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(def) {
      tools.set(def.name, def)
    },
    turnSection(def) {
      if (def.name === 'linwei-phone-inbox') turnSectionEntry = def
    },
    handle(name, fn) {
      handlers.set(name, fn)
    },
    onTimelineChanged(fn) {
      const prev = timelineHandler
      timelineHandler = prev ? async p => { await prev(p); await fn(p) } : fn
    },
    onTurnSettled(fn) {
      turnSettledHandler = fn
    },
    async getTurnState() {
      return { ...currentHead }
    },
    async getTurn({ turn }) {
      if (turn === 1) return structuredClone(openingTurnSnapshot)
      return {
        gameId,
        turn,
        textVersion: currentHead.textVersion,
        variables: { stat_data: structuredClone(openingTurnSnapshot.variables.stat_data) },
      }
    },
    async readGameData() {
      return gameData ? structuredClone(gameData) : null
    },
    async saveGameData({ data }) {
      gameData = structuredClone(data)
    },
    async saveTurnData({ turn, textVersion, data }) {
      const ver = textVersion || currentHead.textVersion
      turnStore.set(`${turn}:${ver}`, { turn, textVersion: ver, data: structuredClone(data) })
      return { turn, textVersion: ver }
    },
    async readTurnData({ turn }) {
      const ver = turn === 1 ? openingTurnSnapshot.textVersion : currentHead.textVersion
      const rec = turnStore.get(`${turn}:${ver}`)
      return rec ? structuredClone(rec) : null
    },
    async generateCandidates(payload) {
      candidateCalls.push(payload)
      return {
        candidates: [
          { text: '刚忙完这阵，窗边光线看着好舒服，晚上想喝点清淡的番茄蛋花汤～' },
          { text: '你画得也太快了吧，顺路帮我带盒酸奶就行！' },
        ],
      }
    },
    async publishState() {},
    async publishStreamingMedia() {},
    async clearStreamingMedia() {},
    async attach() {},
  }

  linweiPlugin.apply({ tavern })
  const getState = handlers.get('linwei-mvu-controller/phone:state')
  const sendWechat = handlers.get('linwei-mvu-controller/phone:wechat-send')
  const getCandidates = handlers.get('linwei-mvu-controller/phone:candidates')
  const wechatTool = tools.get('phone_wechat')

  // 1. 默认第 1 号开场白：保持 0 条微信、0 未读、第 1 天 12:00 同处一室
  const state1 = await getState({ gameId })
  assert.equal(state1.phone.messages.length, 0)
  assert.equal(state1.phone.unreadFromLinwei, 0)
  assert.equal(state1.phone.moments.length, 2)
  assert.equal(state1.context.day, 1)
  assert.equal(state1.context.clock, '12:00')
  assert.equal(state1.context.heroLocation, '客厅画架')
  assert.equal(state1.context.linweiLocation, '客厅画架')
  assert.equal(state1.context.isApart, false)

  // 2. 第 0 轮切换为第 2 号备选开场白（午后手机开局）：自动对齐分处两地上下文 + 预置 2 条林微微信与拍立得速写照片
  currentHead = { turn: 1, textVersion: 'open_v2', greeting: true, generating: false, settling: false, settled: true }
  openingTurnSnapshot = {
    gameId,
    turn: 1,
    textVersion: 'open_v2',
    greeting: true,
    text: afternoonPhoneGreetingBody,
    rawText: afternoonPhoneGreeting,
    variables: { stat_data: structuredClone(afternoonPhoneInitialVariables) },
  }
  await timelineHandler({ gameId, kind: 'opening-switched', turn: 1, textVersion: 'open_v2' })

  const state2 = await getState({ gameId })
  assert.equal(state2.phone.messages.length, 2, '第 2 号开场白应预置 2 条林微刚发来的微信')
  assert.equal(state2.phone.unreadFromLinwei, 2)
  assert.equal(state2.phone.messages[0].sender, 'linwei')
  assert.ok(state2.phone.messages[0].photo.includes('速写本'), '首条预置微信应附带咖啡馆窗边速写本拍立得照片')
  assert.equal(state2.phone.messages[0].gameTime, '第4天 14:29')
  assert.equal(state2.phone.messages[1].gameTime, '第4天 14:30')
  assert.equal(state2.phone.moments.length, 3, '应包含第 4 天午后咖啡馆新动态 + 原 2 条第 1 天动态')
  assert.ok(state2.phone.album.some(p => p.caption.includes('速写本')), '相册应收录预置的窗边速写拍立得照片')
  assert.equal(state2.context.day, 4)
  assert.equal(state2.context.weekday, '周四')
  assert.equal(state2.context.clock, '14:30')
  assert.equal(state2.context.heroLocation, '公司')
  assert.equal(state2.context.linweiLocation, '街角咖啡馆')
  assert.equal(state2.context.presence, '各自独处')
  assert.equal(state2.context.isApart, true)

  // 3. 第 0 轮直接点「✨ 生成候选项」：guidance 应携带预置的 2 条微信历史与分处两地状态
  const candRes = await getCandidates({ gameId, count: 2 })
  assert.equal(candRes.ok, true)
  assert.equal(candRes.candidates.length, 2)
  assert.equal(candidateCalls.length, 1)
  assert.match(candidateCalls[0].guidance, /第4天 14:30（周四）/)
  assert.match(candidateCalls[0].guidance, /陈言在「公司」，林微在「街角咖啡馆」/)
  assert.match(candidateCalls[0].guidance, /速写本/)

  // 4. 第 0 轮直接回微信触发 Turn 2 → turnSection → phone_wechat → turn-settled 全链路保留预置消息
  const sendRes = await sendWechat({ gameId, text: '刚忙完，晚上想喝番茄蛋花汤～' })
  assert.equal(sendRes.ok, true)
  assert.equal(sendRes.triggerMainChat, true)
  assert.equal(sendRes.phone.messages.length, 3)

  currentHead = { turn: 2, textVersion: 'turn2_placeholder', greeting: false, generating: true, settling: false, settled: false }
  const reminder = await turnSectionEntry.text({ gameId, turn: 2, input: sendRes.mainChatText })
  assert.match(reminder, /手机微信互动模式/)
  assert.match(reminder, /番茄蛋花汤/)

  const toolRaw = await wechatTool.execute({ text: '好呀，那我等会顺路买两个熟番茄！' }, { gameId })
  assert.equal(JSON.parse(toolRaw).ok, true)

  currentHead = { turn: 2, textVersion: 'turn2_final', greeting: false, generating: false, settling: false, settled: true }
  await turnSettledHandler({ gameId, turn: 2, textVersion: 'turn2_final', variables: { stat_data: afternoonPhoneInitialVariables } })

  const afterTurn2 = await getState({ gameId })
  assert.equal(afterTurn2.phone.messages.length, 4, '应完整保留 2 条预置消息 + 1 条玩家回复 + 1 条林微回复')

  // 5. 回退到 Turn 1（第 2 号开场白）：干净还原为 2 条预置消息
  currentHead = { turn: 1, textVersion: 'open_v2', greeting: true, generating: false, settling: false, settled: true }
  await timelineHandler({ gameId, kind: 'rewound', turn: 1, textVersion: 'open_v2' })
  const rewoundState = await getState({ gameId })
  assert.equal(rewoundState.phone.messages.length, 2)
  assert.equal(rewoundState.phone.unreadFromLinwei, 2)

  // 6. 切回第 1 号开场白：绝不残留第 2 号开场白的预置消息
  currentHead = { turn: 1, textVersion: 'open_v1', greeting: true, generating: false, settling: false, settled: true }
  openingTurnSnapshot = {
    gameId,
    turn: 1,
    textVersion: 'open_v1',
    greeting: true,
    text: card.data.first_mes,
    rawText: card.data.first_mes,
    variables: { stat_data: structuredClone(initialVariables) },
  }
  await timelineHandler({ gameId, kind: 'opening-switched', turn: 1, textVersion: 'open_v1' })
  const backTo1 = await getState({ gameId })
  assert.equal(backTo1.phone.messages.length, 0, '切回第 1 号开场白后微信列表应恢复为空')
  assert.equal(backTo1.phone.unreadFromLinwei, 0)
  assert.equal(backTo1.context.day, 1)
  assert.equal(backTo1.context.heroLocation, '客厅画架')
})

test('前台工具支持 sender: "player"（陈言微信/照片/朋友圈、同轮已读联动、洗浴未读保持、内嵌锚点流式+结算与重生成/回退对齐、client.js 绿色卡片渲染）', async () => {
  const awakeCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:20', 主角位置: '公司', 林微位置: '开放厨房' },
      日程: { 林微在场状态: '各自独处' },
    }),
  })
  const bathCtx = extractLinweiPhoneContext({
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '22:10', 主角位置: '客厅沙发', 林微位置: '浴室' },
      日程: { 林微在场状态: '洗浴中' },
    }),
  })

  // 1. 纯逻辑：phone_wechat({ sender: 'player' }) 含照片入相册与按 caption 去重 + 同轮林微回复自动标已读
  const init = createInitialPhoneState()
  const initAlbumCount = init.album.length
  const pWechat1 = applyLinweiWechatTool(
    init,
    {
      sender: 'player',
      text: '晚上想吃什么？我顺路买菜',
      photo: '公司楼下晚霞映在玻璃幕墙上的橘色倒影',
      emoji: '🌇',
    },
    awakeCtx,
  )
  assert.equal(pWechat1.ok, true)
  assert.equal(pWechat1.sender, 'player')
  assert.equal(pWechat1.message.sender, 'chenyan')
  assert.equal(pWechat1.message.status, 'unread')
  assert.equal(pWechat1.message.photo, '公司楼下晚霞映在玻璃幕墙上的橘色倒影')
  assert.equal(pWechat1.state.album.length, initAlbumCount + 1)
  assert.equal(pWechat1.state.album[0].source, 'player')
  assert.equal(pWechat1.state.album[0].location, '公司')

  // 重复发同一张照片（纯图不配文字）→ 相册按 caption 去重不重复入库
  const pWechat2 = applyLinweiWechatTool(
    pWechat1.state,
    { sender: 'player', photo: '公司楼下晚霞映在玻璃幕墙上的橘色倒影' },
    awakeCtx,
  )
  assert.equal(pWechat2.ok, true)
  assert.equal(pWechat2.state.album.length, initAlbumCount + 1, '相同 caption 照片应去重')
  assert.equal(pWechat2.state.messages.filter(m => m.sender === 'chenyan' && m.status === 'unread').length, 2)

  // 同轮后续林微调用 phone_wechat({ sender: 'linwei' }) 回复 → 自动把前面陈言未读消息全部标为已读
  const lReply = applyLinweiWechatTool(
    pWechat2.state,
    { sender: 'linwei', text: '想吃番茄牛腩！晚霞真好看' },
    awakeCtx,
  )
  assert.equal(lReply.ok, true)
  assert.equal(lReply.sender, 'linwei')
  assert.equal(lReply.markedReadCount, 2)
  assert.equal(lReply.state.messages.filter(m => m.sender === 'chenyan' && m.status === 'unread').length, 0)

  // 林微处于洗浴中时：陈言仍可发微信并保持未读，林微回复仍被温和拦截
  const pBathWechat = applyLinweiWechatTool(
    lReply.state,
    { sender: 'player', text: '我先去阳台收衣服，你洗完澡喊我' },
    bathCtx,
  )
  assert.equal(pBathWechat.ok, true)
  assert.equal(pBathWechat.held, true)
  assert.equal(pBathWechat.heldReason, '洗浴中')
  assert.equal(pBathWechat.message.status, 'unread')
  assert.equal(pBathWechat.message.heldReason, '洗浴中')
  const lBathBlocked = applyLinweiWechatTool(
    pBathWechat.state,
    { sender: 'linwei', text: '好' },
    bathCtx,
  )
  assert.equal(lBathBlocked.ok, false)
  assert.equal(lBathBlocked.blocked, true)
  assert.equal(pBathWechat.state.messages.at(-1).status, 'unread', '林微不便看手机时陈言消息应保持未读')

  // 2. 纯逻辑：phone_moment({ sender: 'player' }) 支持发动态（含配图入相册）、点赞与评论
  const pMomPost = applyLinweiMomentTool(
    init,
    {
      sender: 'player',
      action: 'post',
      text: '终于下班了，去买点热乎的夜宵',
      photo: '傍晚街角暖黄路灯下的热气腾腾小吃摊',
      location: '街区商店',
    },
    awakeCtx,
  )
  assert.equal(pMomPost.ok, true)
  assert.equal(pMomPost.sender, 'player')
  assert.equal(pMomPost.moment.author, 'chenyan')
  assert.equal(pMomPost.moment.authorName, '陈言')
  assert.equal(pMomPost.moment.seenByLinwei, false)
  assert.equal(pMomPost.state.album[0].caption, '傍晚街角暖黄路灯下的热气腾腾小吃摊')
  assert.equal(pMomPost.state.album[0].source, 'player')

  // 陈言给林微朋友圈点赞（幂等）与评论，即使林微在洗浴中也可正常写入
  const pMomLike = applyLinweiMomentTool(
    pMomPost.state,
    { sender: 'player', action: 'like', momentId: 'mom_init_2' },
    bathCtx,
  )
  assert.equal(pMomLike.ok, true)
  assert.equal(pMomLike.sender, 'player')
  assert.ok(pMomLike.moment.likes.includes('陈言'))
  const pMomComment = applyLinweiMomentTool(
    pMomLike.state,
    { sender: 'player', action: 'comment', momentId: 'mom_init_2', text: '周末带我一起去尝尝手冲' },
    bathCtx,
  )
  assert.equal(pMomComment.ok, true)
  assert.equal(pMomComment.sender, 'player')
  assert.equal(pMomComment.comment.author, 'chenyan')
  assert.equal(pMomComment.comment.authorName, '陈言')
  assert.equal(pMomComment.moment.seenByLinwei, false)

  // 3. 提示词防重复与自然语言同步指引校验
  const naturalReminder = buildPhoneTurnReminder(init, awakeCtx, '我掏出手机给林微发微信问她晚上吃什么', 2)
  assert.ok(naturalReminder.includes('sender: "player"'))
  assert.ok(naturalReminder.includes('不抢玩家控制权'))
  const bathNaturalReminder = buildPhoneTurnReminder(init, bathCtx, '我给林微发微信说先睡了', 2)
  assert.ok(bathNaturalReminder.includes('洗浴中'))
  assert.ok(bathNaturalReminder.includes('保持未读'))
  const uiWechatReminder = buildPhoneTurnReminder(init, awakeCtx, '[手机微信] 我给林微发了条微信：「晚上吃什么」', 2)
  assert.ok(uiWechatReminder.includes('严禁') && uiWechatReminder.includes('sender: "player"'))
  const uiMomentReminder = buildPhoneTurnReminder(init, awakeCtx, '[手机朋友圈] 我发了条新朋友圈：「下班了」', 2)
  assert.ok(uiMomentReminder.includes('严禁') && uiMomentReminder.includes('sender: "player"'))

  // 4. 宿主集成：自然语言输入 → 同轮 player+linwei 微信与 player 朋友圈流式锚点 + 结算绑定 + 重生成/回退对齐
  const gameId = 'game_player_sender_01'
  const baseStat = {
    stat_data: makeBaseline({
      时空: { 累计天数: 2, 星期: '周二', 当前时间: '18:20', 主角位置: '公司', 林微位置: '开放厨房' },
      日程: { 林微在场状态: '各自独处' },
    }),
  }
  const tools = new Map()
  const handlers = new Map()
  const events = new Map()
  let turnSectionFn = null
  let onTurnSettledFn = null
  const turnDataByVersion = new Map()
  let gameDataStore = null
  let currentTurn = 1
  let currentTextVersion = 'v1'
  let generating = false
  let settled = true
  let livePrefix = ''
  const streamingCalls = []
  const clearCalls = []
  const attachedCalls = []

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(def) {
      tools.set(def.name, def)
    },
    handle(name, fn) {
      handlers.set(name, fn)
    },
    turnSection(def) {
      if (def.name === 'linwei-phone-inbox') turnSectionFn = def.text
    },
    on(event, fn) {
      events.set(event, fn)
    },
    onTurnSettled(fn) {
      const prev = onTurnSettledFn
      onTurnSettledFn = prev ? async p => { await prev(p); await fn(p) } : fn
    },
    async getTurnState() {
      return { turn: currentTurn, textVersion: currentTextVersion, generating, settling: false, settled }
    },
    async getTurn() {
      return { turn: currentTurn, variables: baseStat }
    },
    async readGameData() {
      return gameDataStore ? structuredClone(gameDataStore) : null
    },
    async saveGameData({ data }) {
      gameDataStore = structuredClone(data)
    },
    async readTurnData({ turn }) {
      return turnDataByVersion.get(`${turn}:${currentTextVersion}`) || null
    },
    async saveTurnData({ turn, textVersion, data }) {
      const ver = textVersion || currentTextVersion
      const rec = { turn, textVersion: ver, data: structuredClone(data) }
      turnDataByVersion.set(`${turn}:${ver}`, rec)
      return rec
    },
    async publishState() {},
    async getReplyPrefix() {
      return livePrefix
    },
    async publishStreamingMedia({ gameId: gid, turn, item }) {
      streamingCalls.push({ gameId: gid, turn, item: structuredClone(item) })
      return { id: `stream:${streamingCalls.length}`, turn, item }
    },
    async clearStreamingMedia({ gameId: gid, turn }) {
      clearCalls.push({ gameId: gid, turn })
      return { removed: 1 }
    },
    async attach({ gameId: gid, turn, textVersion, item }) {
      attachedCalls.push({ gameId: gid, turn, textVersion, item: structuredClone(item) })
      return { id: `media:${attachedCalls.length}` }
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })
  const wechatTool = tools.get('phone_wechat')
  const momentTool = tools.get('phone_moment')
  assert.deepEqual(wechatTool.parameters.properties.sender.enum, ['linwei', 'player'])
  assert.deepEqual(momentTool.parameters.properties.sender.enum, ['linwei', 'player'])
  assert.ok(wechatTool.instruction.includes('sender: "player"'))
  assert.ok(wechatTool.instruction.includes('不抢玩家控制权'))
  assert.ok(momentTool.instruction.includes('sender: "player"'))
  assert.ok(momentTool.instruction.includes('不抢玩家控制权'))

  // 先落盘 Turn 1 空基线
  await onTurnSettledFn({ gameId, turn: 1, textVersion: 'v1', variables: baseStat })

  // Turn 2（版本 v2a）：玩家主输入框自然语言触发 → 陈言发微信(含照片) → 林微微信回复 → 陈言发朋友圈
  currentTurn = 2
  currentTextVersion = 'v2a'
  generating = true
  settled = false
  const turnPrompt = await turnSectionFn({
    gameId,
    turn: 2,
    input: '我给林微发微信问她晚上吃什么并拍了张晚霞，又顺手发了条下班朋友圈',
  })
  assert.ok(turnPrompt.includes('玩家自然语言同步指引'))

  livePrefix = '你站在公司楼下对着晚霞按下快门，顺手给林微发了条微信。'
  const rPlayerMsg = JSON.parse(
    await wechatTool.execute(
      { sender: 'player', text: '晚上吃什么呀？', photo: '写字楼外的橘粉色晚霞' },
      { gameId },
    ),
  )
  assert.equal(rPlayerMsg.ok, true)
  assert.equal(rPlayerMsg.sender, 'player')

  livePrefix = '你站在公司楼下对着晚霞按下快门，顺手给林微发了条微信。\n\n几乎没过十秒，厨房里的手机屏幕就亮了起来。'
  const rLinweiMsg = JSON.parse(
    await wechatTool.execute({ sender: 'linwei', text: '想喝玉米排骨汤～' }, { gameId }),
  )
  assert.equal(rLinweiMsg.ok, true)
  assert.equal(rLinweiMsg.sender, 'linwei')
  assert.equal(rLinweiMsg.markedReadCount, 1, '同轮林微回复应自动把陈言刚发的未读微信标为已读')

  const rPlayerMom = JSON.parse(
    await momentTool.execute(
      { sender: 'player', action: 'post', text: '下班路上的晚霞', photo: '写字楼外的橘粉色晚霞', location: '公司' },
      { gameId },
    ),
  )
  assert.equal(rPlayerMom.ok, true)
  assert.equal(rPlayerMom.sender, 'player')

  assert.equal(streamingCalls.length, 3)
  assert.equal(streamingCalls[0].item.data.sender, 'player')
  assert.equal(streamingCalls[0].item.data.senderName, '陈言')
  assert.deepEqual(streamingCalls[0].item.anchorPoint, { para: 1 })
  assert.equal(streamingCalls[1].item.data.sender, 'linwei')
  assert.equal(streamingCalls[1].item.data.senderName, '林微')
  assert.deepEqual(streamingCalls[1].item.anchorPoint, { para: 2 })
  assert.equal(streamingCalls[2].item.data.sender, 'player')
  assert.equal(streamingCalls[2].item.data.actorName, '陈言')

  generating = false
  settled = true
  await onTurnSettledFn({ gameId, turn: 2, textVersion: 'v2a', variables: baseStat })
  assert.equal(attachedCalls.length, 3)
  assert.deepEqual(
    attachedCalls.map(c => ({ turn: c.turn, ver: c.textVersion, kind: c.item.kind, sender: c.item.data.sender })),
    [
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_WECHAT_KIND, sender: 'player' },
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_WECHAT_KIND, sender: 'linwei' },
      { turn: 2, ver: 'v2a', kind: PHONE_MEDIA_MOMENT_KIND, sender: 'player' },
    ],
  )
  const settledV2a = await handlers.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(settledV2a.phone.messages.length, 2)
  assert.equal(settledV2a.phone.messages[0].sender, 'chenyan')
  assert.equal(settledV2a.phone.messages[0].status, 'read')
  assert.equal(settledV2a.phone.messages[1].sender, 'linwei')
  assert.equal(settledV2a.phone.album.filter(a => a.caption === '写字楼外的橘粉色晚霞').length, 1, '微信与朋友圈同图应去重')

  // 重生成 Turn 2（版本 v2b，不调工具）→ 干净回到 Turn 1 基线，不残留 v2a 的陈言消息/朋友圈/内嵌卡片
  currentTextVersion = 'v2b'
  generating = true
  settled = false
  await turnSectionFn({ gameId, turn: 2, input: '我决定直接回家当面问她' })
  generating = false
  settled = true
  await onTurnSettledFn({ gameId, turn: 2, textVersion: 'v2b', variables: baseStat })
  assert.equal(attachedCalls.length, 3)
  const settledV2b = await handlers.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(settledV2b.phone.messages.length, 0)

  // 回退到 Turn 1 → 清理流式媒体且状态干净
  currentTurn = 1
  currentTextVersion = 'v1'
  const clearsBefore = clearCalls.length
  events.get('story-rewound')({ gameId })
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(clearCalls.length, clearsBefore + 1)
  const afterRewind = await handlers.get('linwei-mvu-controller/phone:state')({ gameId })
  assert.equal(afterRewind.phone.messages.length, 0)

  // 5. client.js 渲染 sender: "player" vs "linwei" 内嵌卡片视觉区分校验
  const clientCode = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  let loadedDef = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(def) {
          loadedDef = def
        },
      },
    },
  }
  vm.runInNewContext(clientCode, sandbox)
  const fakeReact = {
    Fragment: Symbol('Fragment'),
    createElement(type, props, ...children) {
      return { type, props: props || {}, children: children.flat() }
    },
    useState(init) {
      return [typeof init === 'function' ? init() : init, () => {}]
    },
    useEffect() {},
    useRef(init) {
      return { current: init }
    },
  }
  const mod = loadedDef.factory(() => fakeReact)
  const { InlineWechatMediaCard, InlineMomentMediaCard, UNIFIED_CSS } = mod.__test
  const collectText = node => {
    if (node === null || node === undefined || typeof node === 'boolean') return ''
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (Array.isArray(node)) return node.map(collectText).join(' ')
    if (typeof node.type === 'function') return collectText(node.type(node.props))
    return collectText(node.children)
  }

  const playerWechatEl = InlineWechatMediaCard({
    item: buildWechatMediaItem({
      id: 'msg_p1',
      sender: 'chenyan',
      text: '晚上想吃番茄牛腩还是玉米排骨汤？'.repeat(3),
      photo: '写字楼外的橘粉色晚霞',
      emoji: '🌇',
      gameTime: '第2天 18:20',
    }),
  })
  assert.equal(playerWechatEl.props['data-sender'], 'player')
  assert.ok(playerWechatEl.props.className.includes('is-player'))
  assert.equal(playerWechatEl.props['aria-label'], '陈言的微信消息')
  const pWechatText = collectText(playerWechatEl)
  assert.ok(pWechatText.includes('陈言 · 微信'))
  assert.ok(pWechatText.includes('写字楼外的橘粉色晚霞'))
  assert.ok(pWechatText.includes('🌇'))

  const linweiWechatEl = InlineWechatMediaCard({
    item: buildWechatMediaItem({
      id: 'msg_l1',
      sender: 'linwei',
      text: '想喝玉米排骨汤～',
      gameTime: '第2天 18:21',
    }),
  })
  assert.equal(linweiWechatEl.props['data-sender'], 'linwei')
  assert.ok(linweiWechatEl.props.className.includes('is-linwei'))
  assert.ok(collectText(linweiWechatEl).includes('林微 · 微信'))

  const playerMomentPostEl = InlineMomentMediaCard({
    item: buildMomentMediaItem(pMomPost, awakeCtx),
  })
  assert.equal(playerMomentPostEl.props['data-sender'], 'player')
  assert.ok(playerMomentPostEl.props.className.includes('is-player'))
  const pMomPostText = collectText(playerMomentPostEl)
  assert.ok(pMomPostText.includes('陈言 · 朋友圈'))
  assert.ok(pMomPostText.includes('傍晚街角暖黄路灯下的热气腾腾小吃摊'))
  assert.ok(pMomPostText.includes('街区商店'))

  const playerMomentLikeEl = InlineMomentMediaCard({
    item: buildMomentMediaItem(pMomLike, bathCtx),
  })
  assert.equal(playerMomentLikeEl.props['data-sender'], 'player')
  assert.ok(playerMomentLikeEl.props.className.includes('is-player'))
  assert.ok(collectText(playerMomentLikeEl).includes('陈言 · 朋友圈点赞'))

  const playerMomentCommentEl = InlineMomentMediaCard({
    item: buildMomentMediaItem(pMomComment, bathCtx),
  })
  assert.equal(playerMomentCommentEl.props['data-sender'], 'player')
  assert.ok(playerMomentCommentEl.props.className.includes('is-player'))
  const pMomCmtText = collectText(playerMomentCommentEl)
  assert.ok(pMomCmtText.includes('陈言 · 朋友圈评论'))
  assert.ok(pMomCmtText.includes('周末带我一起去尝尝手冲'))

  assert.ok(UNIFIED_CSS.includes('.lw-inline-card.is-player'))
  assert.ok(UNIFIED_CSS.includes('.lw-inline-badge.is-player'))
  assert.ok(UNIFIED_CSS.includes('.lw-inline-dot.is-player'))
  assert.ok(UNIFIED_CSS.includes('.lw-inline-card.lw-inline-wechat.is-linwei'))
})

test('回归：重生成 Turn 6 时 turnSection(turn=7, storyTurn=6) + onTimelineChanged(kind="regenerate") 绝不撤回 sender="player" 微信消息与内嵌卡片', async () => {
  const gameId = 'game_regen_player_retract_regression'
  const statTurn5 = {
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:17', 主角位置: '客厅沙发', 林微位置: '客厅画架' },
      日程: { 林微在场状态: '客厅共处' },
    }),
  }
  const statTurn6 = {
    stat_data: makeBaseline({
      时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:30', 主角位置: '客厅沙发', 林微位置: '客厅画架' },
      日程: { 林微在场状态: '客厅共处' },
    }),
  }

  const tools = new Map()
  const handlers = new Map()
  let turnSectionFn = null
  let timelineChangedFn = null
  let onTurnSettledFn = null
  const turnDataByVersion = new Map()
  let gameDataStore = null
  let currentTurn = 5
  let currentTextVersion = 'v5'
  let generating = false
  let settling = false
  let settled = true
  let turn6HasStatData = true
  const streamingCalls = []
  const clearCalls = []
  const attachedCalls = []

  const mockTavern = {
    registerMvuController() {},
    registerWorldbookGate() {},
    registerTool(def) {
      tools.set(def.name, def)
    },
    handle(name, fn) {
      handlers.set(name, fn)
    },
    turnSection(def) {
      if (def.name === 'linwei-phone-inbox') turnSectionFn = def.text
    },
    onTimelineChanged(fn) {
      const prev = timelineChangedFn
      timelineChangedFn = prev ? async p => { await prev(p); await fn(p) } : fn
    },
    onTurnSettled(fn) {
      const prev = onTurnSettledFn
      onTurnSettledFn = prev ? async p => { await prev(p); await fn(p) } : fn
    },
    async getTurnState() {
      return { turn: currentTurn, textVersion: currentTextVersion, generating, settling, settled }
    },
    async getTurn({ turn }) {
      if (turn === 5) return { turn: 5, variables: statTurn5 }
      if (turn === 6 && turn6HasStatData) return { turn: 6, variables: statTurn6 }
      return null
    },
    async readGameData() {
      return gameDataStore ? structuredClone(gameDataStore) : null
    },
    async saveGameData({ data }) {
      gameDataStore = structuredClone(data)
    },
    async readTurnData({ turn }) {
      if (turn === 5) return turnDataByVersion.get('5:v5') || null
      return turnDataByVersion.get(`${turn}:${currentTextVersion}`) || null
    },
    async saveTurnData({ turn, textVersion, data }) {
      const ver = textVersion || currentTextVersion
      const rec = { turn, textVersion: ver, data: structuredClone(data) }
      turnDataByVersion.set(`${turn}:${ver}`, rec)
      return rec
    },
    async publishState() {},
    async getReplyPrefix({ turn } = {}) {
      // 模拟真实宿主 readReplyPrefix：不传 turn 时返回当前运行 attempt（Step 1 为空串）；
      // 若误传 storyTurn=6，会命中历史 native attempt 6 的旧 5 段正文导致锚点掉到文末！
      if (turn === 6) {
        return '旧段一\n\n旧段二\n\n旧段三\n\n旧段四\n\n“这样以后谁忘了，一看就知道，不用猜。”'
      }
      return ''
    },
    async publishStreamingMedia({ gameId: gid, turn, item }) {
      streamingCalls.push({ gameId: gid, turn, item: structuredClone(item) })
      return { id: `stream:${streamingCalls.length}`, turn, item }
    },
    async clearStreamingMedia({ gameId: gid, turn }) {
      clearCalls.push({ gameId: gid, turn })
      return { removed: 1 }
    },
    async attach({ gameId: gid, turn, textVersion, item }) {
      attachedCalls.push({ gameId: gid, turn, textVersion, item: structuredClone(item) })
      return { id: `media:${attachedCalls.length}` }
    },
  }

  linweiPlugin.apply({ tavern: mockTavern })
  const wechatTool = tools.get('phone_wechat')
  const getState = handlers.get('linwei-mvu-controller/phone:state')

  // 1. 预置 Turn 5（2 条消息）与旧版 Turn 6（v6_old，3 条消息）
  const basePhone5 = createInitialPhoneState()
  basePhone5.messages = [
    {
      id: 'msg_t5_p',
      sender: 'chenyan',
      text: '怎么突然尿急了，你没事吧',
      photo: '',
      emoji: '',
      gameTime: '第1天 12:17',
      day: 1,
      clock: '12:17',
      status: 'read',
      heldReason: '',
      createdAt: '2026-12-14T07:42:11.000Z',
    },
    {
      id: 'msg_t5_l',
      sender: 'linwei',
      text: '没事啦，有点不好意思😳',
      photo: '',
      emoji: '😳',
      gameTime: '第1天 12:17',
      day: 1,
      clock: '12:17',
      status: 'read',
      heldReason: '',
      createdAt: '2026-12-14T07:42:19.000Z',
    },
  ]
  turnDataByVersion.set('5:v5', { turn: 5, textVersion: 'v5', data: { phone: basePhone5 } })

  const oldPhone6 = structuredClone(basePhone5)
  oldPhone6.messages.push({
    id: 'msg_t6_old',
    sender: 'linwei',
    text: '……我这就把你备注改成「爱开玩笑的新室友」',
    photo: '',
    emoji: '🙈',
    gameTime: '第1天 12:30',
    day: 1,
    clock: '12:30',
    status: 'read',
    heldReason: '',
    createdAt: '2026-12-14T07:52:56.000Z',
  })
  turnDataByVersion.set('6:v6_old', { turn: 6, textVersion: 'v6_old', data: { phone: oldPhone6 } })
  currentTurn = 6
  currentTextVersion = 'v6_old'

  // 2. 重生成 Turn 6：宿主传入原生 attempt turn=7 与逻辑 storyTurn=6，且新分支 Turn 6 尚无 stat_data
  generating = true
  settling = false
  settled = false
  turn6HasStatData = false
  await turnSectionFn({
    gameId,
    turn: 7,
    storyTurn: 6,
    input: '当着她的面在微信回一句「收到，不问了」，把刚才那点尴尬变成两人间的小玩笑',
  })

  // 3. 前台调用 phone_wechat({ sender: 'player', text: '收到，不问了' })
  const toolRes = JSON.parse(
    await wechatTool.execute({ sender: 'player', text: '收到，不问了' }, { gameId }),
  )
  assert.equal(toolRes.ok, true)
  assert.equal(toolRes.sender, 'player')
  assert.equal(toolRes.gameTime, '第1天 12:17', '应从 Turn 5 继承真实游戏时间，而非回退到 12:00')
  assert.equal(streamingCalls.length, 1)
  assert.equal(streamingCalls[0].turn, 6, '流式内嵌卡片应绑定逻辑 storyTurn=6 而非 attempt=7')
  assert.equal(streamingCalls[0].item.anchor, '', 'Step 1 无前缀文本调工具应锚定在开头而非误读旧轮正文')
  assert.deepEqual(streamingCalls[0].item.anchorPoint, { para: 0, end: 0 })
  assert.equal(streamingCalls[0].item.data.sender, 'player')
  assert.equal(streamingCalls[0].item.data.text, '收到，不问了')

  // 4. 前台生成完毕 → 宿主先触发 onTimelineChanged({ kind: 'regenerate', turn: 6 })，此时后台结算尚未完成
  generating = false
  settling = true
  settled = false
  currentTurn = 6
  currentTextVersion = 'v6_new'
  const clearsBeforeRegenEvent = clearCalls.length
  timelineChangedFn({ gameId, kind: 'regenerate', turn: 6, textVersion: 'v6_new' })
  await new Promise(resolve => setTimeout(resolve, 15))
  assert.equal(
    clearCalls.length,
    clearsBeforeRegenEvent,
    'onTimelineChanged(kind="regenerate") 绝不能在 onTurnSettled 之前清空流式内嵌卡片',
  )
  const midState = await getState({ gameId })
  assert.deepEqual(
    midState.phone.messages.map(m => m.text),
    ['怎么突然尿急了，你没事吧', '没事啦，有点不好意思😳', '收到，不问了'],
    'regenerate 事件后手机聊天列表应保持「收到，不问了」且不混入旧版 v6_old 消息',
  )

  // 5. 后台结算完成 → onTurnSettled({ turn: 6, textVersion: 'v6_new' }) 锚定落盘并 attach 内嵌卡片
  settling = false
  settled = true
  turn6HasStatData = true
  await onTurnSettledFn({ gameId, turn: 6, textVersion: 'v6_new', variables: statTurn6 })
  assert.equal(attachedCalls.length, 1, 'onTurnSettled 应将「收到，不问了」内嵌卡片永久 attach 到 (turn=6, v6_new)')
  assert.equal(attachedCalls[0].turn, 6)
  assert.equal(attachedCalls[0].textVersion, 'v6_new')
  assert.equal(attachedCalls[0].item.anchor, '')
  assert.deepEqual(attachedCalls[0].item.anchorPoint, { para: 0, end: 0 })
  assert.equal(attachedCalls[0].item.data.sender, 'player')
  assert.equal(attachedCalls[0].item.data.text, '收到，不问了')

  const settledState = await getState({ gameId })
  assert.deepEqual(
    settledState.phone.messages.map(m => m.text),
    ['怎么突然尿急了，你没事吧', '没事啦，有点不好意思😳', '收到，不问了'],
    '结算后「收到，不问了」绝不能被撤回',
  )

  // 6. 回退到 Turn 5（kind="rollback"）仍能正常清理并还原为 2 条消息
  currentTurn = 5
  currentTextVersion = 'v5'
  timelineChangedFn({ gameId, kind: 'rollback', turn: 5, textVersion: 'v5' })
  await new Promise(resolve => setTimeout(resolve, 15))
  const rolledBack = await getState({ gameId })
  assert.equal(rolledBack.phone.messages.length, 2)
})

test('防滚雪球回归：本轮经过分钟每轮结算后自动归零（连续 5 轮 delta +2、set 5、及脏旧存档 16 跑 delta +2 均精确推进）', async () => {
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })

  // 1) 连续 5 轮故意用 delta +2：每轮推进 +2（总计 +10，绝不滚雪球到 2+4+6+8+10=30），且每轮结算后本轮经过分钟均为 0
  let cur = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '12:00', 本轮经过分钟: 0 } })
  const expectedClocks = ['12:02', '12:04', '12:06', '12:08', '12:10']
  for (let i = 0; i < 5; i++) {
    const res = await mod.resumeVariables({
      operationId: `op-anti-snowball-delta-${i + 1}`,
      chatId: 'c-anti-snowball',
      branchId: 'main',
      basedOnRevision: i + 1,
      sessionId: 's-anti-snowball',
      turn: i + 1,
      messageId: i + 1,
      swipeId: 0,
      storyText: '两人简短聊了一句。',
      currentVariables: { stat_data: cur },
      mvuControllers: [engineCtrl],
      submission: {
        operations: [{ op: 'delta', path: '/stat_data/时空/本轮经过分钟', value: 2 }],
      },
    })
    assert.equal(res.receipt.status, 'updated', `第 ${i + 1} 轮结算应成功（无 no-effect 报错）`)
    assert.deepEqual(res.receipt.failures, [])
    assert.equal(res.variables.stat_data.时空.当前时间, expectedClocks[i], `第 ${i + 1} 轮应精确推进 +2 分钟`)
    assert.equal(res.variables.stat_data.时空.本轮经过分钟, 0, `第 ${i + 1} 轮结算后本轮经过分钟必须归零`)
    cur = res.variables.stat_data
  }

  // 2) 第 6 轮用 replace (set 5)：精确推进 +5 分钟（12:10 -> 12:15），结算后本轮经过分钟归零
  const resSet5 = await mod.resumeVariables({
    operationId: 'op-anti-snowball-set-5',
    chatId: 'c-anti-snowball',
    branchId: 'main',
    basedOnRevision: 6,
    sessionId: 's-anti-snowball',
    turn: 6,
    messageId: 6,
    swipeId: 0,
    storyText: '两人坐下来多聊了五分钟。',
    currentVariables: { stat_data: cur },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 5 }],
    },
  })
  assert.equal(resSet5.receipt.status, 'updated')
  assert.deepEqual(resSet5.receipt.failures, [])
  assert.equal(resSet5.variables.stat_data.时空.当前时间, '12:15')
  assert.equal(resSet5.variables.stat_data.时空.本轮经过分钟, 0)

  // 3) 兼容旧存档脏值 16：当前时间 12:46、本轮经过分钟 16，下一轮 LLM 发 delta +2 只推进 +2 分钟（12:48，绝不是 13:04），并将本轮经过分钟自愈归零
  const dirtySave = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '12:46', 本轮经过分钟: 16 } })
  const resDirtyDelta = await mod.resumeVariables({
    operationId: 'op-dirty-save-delta-2',
    chatId: 'c-dirty-save',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-dirty-save',
    turn: 10,
    messageId: 10,
    swipeId: 0,
    storyText: '随口回了一句话。',
    currentVariables: { stat_data: dirtySave },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'delta', path: '/stat_data/时空/本轮经过分钟', value: 2 }],
    },
  })
  assert.equal(resDirtyDelta.receipt.status, 'updated')
  assert.deepEqual(resDirtyDelta.receipt.failures, [])
  assert.equal(resDirtyDelta.variables.stat_data.时空.当前时间, '12:48', '脏旧存档 delta +2 只能推进 +2 分钟，绝不能跳 18 分钟到 13:04')
  assert.equal(resDirtyDelta.variables.stat_data.时空.本轮经过分钟, 0, '脏旧存档结算后应自愈归零')

  // 自愈后再跑一轮 delta +2，继续精确推进 +2 分钟（12:48 -> 12:50）
  const resAfterHeal = await mod.resumeVariables({
    operationId: 'op-dirty-save-next',
    chatId: 'c-dirty-save',
    branchId: 'main',
    basedOnRevision: 2,
    sessionId: 's-dirty-save',
    turn: 11,
    messageId: 11,
    swipeId: 0,
    storyText: '又回了一句。',
    currentVariables: { stat_data: resDirtyDelta.variables.stat_data },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'delta', path: '/stat_data/时空/本轮经过分钟', value: 2 }],
    },
  })
  assert.equal(resAfterHeal.receipt.status, 'updated')
  assert.equal(resAfterHeal.variables.stat_data.时空.当前时间, '12:50')
  assert.equal(resAfterHeal.variables.stat_data.时空.本轮经过分钟, 0)

  // 4) 脏旧存档本轮未触碰本轮经过分钟时，也默认推进 +2 并自愈归零
  const resDirtyUntouched = await mod.resumeVariables({
    operationId: 'op-dirty-save-untouched',
    chatId: 'c-dirty-save-2',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-dirty-save-2',
    turn: 10,
    messageId: 10,
    swipeId: 0,
    storyText: '简短搭话。',
    currentVariables: { stat_data: dirtySave },
    mvuControllers: [engineCtrl],
    submission: { operations: [] },
  })
  assert.equal(resDirtyUntouched.receipt.status, 'updated')
  assert.equal(resDirtyUntouched.variables.stat_data.时空.当前时间, '12:48')
  assert.equal(resDirtyUntouched.variables.stat_data.时空.本轮经过分钟, 0)

  // 5) 提示词规范校验：01_[mvu_update] 时空与移动 明确说明仅本轮、自动归零、用 set、严禁累加
  const timeRuleEntry = mvuUpdateEntries.find(e => e.comment === '01_[mvu_update] 时空与移动')
  assert.ok(timeRuleEntry)
  assert.match(timeRuleEntry.content, /仅表示本轮消耗的分钟数/)
  assert.match(timeRuleEntry.content, /自动归零/)
  assert.match(timeRuleEntry.content, /set/)
  assert.match(timeRuleEntry.content, /严禁累加历史值/)
})

test('彻底移除 /记忆与扩展/最近事件 且保持旧存档向后兼容', () => {
  // 1) 初始变量与第 2 号开场白初始变量均不包含 最近事件
  assert.equal(Object.hasOwn(initialVariables.记忆与扩展, '最近事件'), false)
  assert.equal(Object.hasOwn(initialVariables.记忆与扩展.$meta.classification, '最近事件'), false)
  assert.equal(Object.hasOwn(afternoonPhoneInitialVariables.记忆与扩展, '最近事件'), false)
  assert.equal(afternoonPhoneGreeting.includes('最近事件'), false)

  // 2) 所有 [mvu_update] 与 [mvu_code] 条目不再出现 /记忆与扩展/最近事件
  const card = buildMvuCard()
  for (const entry of card.data.character_book.entries) {
    assert.equal(entry.content.includes('最近事件'), false, `世界书条目 ${entry.comment} 不应再包含最近事件`)
  }

  // 3) 旧存档仍残留 /记忆与扩展/最近事件 时，控制器 tick/modulate 与世界书门控零报错运行
  const legacyBaseline = makeBaseline()
  legacyBaseline.记忆与扩展.最近事件 = '旧存档残留的最近事件文本'
  const ctrl = createLinweiMvuController()
  const modRes = ctrl.modulate({
    baseline: legacyBaseline,
    state: structuredClone(legacyBaseline),
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 1 }],
    toolOperations: [],
    storyText: '一起喝了杯热茶。',
  })
  assert.equal(modRes.operations.length, 1)
  const tickRes = ctrl.tick({
    baseline: legacyBaseline,
    state: structuredClone(legacyBaseline),
    llmOperations: [],
    toolOperations: [],
    seededRandom: makeSeededRandom('legacy-compat'),
  })
  assert.equal(tickRes.set['/时空/当前时间'], '12:02')
  const gateRes = resolveLinweiWorldbookGate({ stage: 'foreground', statData: legacyBaseline })
  assert.equal(gateRes['[阶段1] 陌生合租边界'], true)
})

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

test('client.js 状态栏升级校验：已移除最近事件，升级为「📅 待履行约定」清单与四档徽标', () => {
  const clientSource = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  assert.doesNotThrow(() => new vm.Script(clientSource, { filename: 'mvu-plugin/client.js' }))
  assert.equal(clientSource.includes('mem.最近事件'), false, 'client.js 不应再读取 mem.最近事件')
  assert.equal(clientSource.includes("'最近事件'"), false, 'client.js 不应再渲染「最近事件」标题')
  assert.ok(clientSource.includes('📅 待履行约定'), 'client.js 应渲染「📅 待履行约定」清单')
  assert.ok(clientSource.includes("call(ui, 'appointments:state'"), 'client.js 应查询 appointments:state')
  assert.ok(clientSource.includes("watchState?.(gameId, 'appointments'"), 'client.js 应订阅 appointments 频道实时同步')
  assert.ok(clientSource.includes('暂无待履行约定'), 'client.js 应提供简洁空态')
  for (const badge of ['待办', '即将到点', '已到点', '已超时']) {
    assert.ok(clientSource.includes(`'${badge}'`), `client.js 应支持动态状态徽标「${badge}」`)
  }
})
