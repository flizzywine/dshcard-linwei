import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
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
  OPENING_PRESET_FRIDAY_SCHEDULE,
  detectLinweiOpeningPreset,
  buildAfternoonPhoneInitialVariables,
  buildFridayScheduleInitialVariables,
  VALID_SCENE_LOCATIONS,
  normalizeSceneLocation,
  normalizeLocationOperations,
} from '../mvu-plugin/controller.mjs'
import * as linweiPlugin from '../mvu-plugin/index.mjs'
import {
  buildMvuCard,
  buildMvuCodeEntries,
  dynamicWorldbookEntries,
  initialVariables,
  afternoonPhoneInitialVariables,
  afternoonPhoneGreetingBody,
  afternoonPhoneGreeting,
  fridayScheduleInitialVariables,
  fridayScheduleGreetingBody,
  fridayScheduleGreeting,
  mvuUpdateEntries,
} from '../mvu/card-source.mjs'
import {
  loadDshTavernDomainModules,
  makeSeededRandom,
  makeBaseline,
  createRunControllerTurn,
} from './helpers.mjs'

const {
  buildMvuDependencyGraph,
  compileMvuDerivedGraph,
  mergeDerivedAutoClassification,
  createMvuSettlementModule,
  createMvuBackgroundTaskFrame,
  projectMvuBackgroundRequest,
  isCodeOwnedPath,
  isCoManagedPath,
  buildMvuForegroundPolicy,
  isPathHiddenFromForeground,
  isSubtreeHiddenFromForeground,
  isUpdateHiddenFromForeground,
  isDirectoryHiddenFromForeground,
  validateForegroundHidden,
  ensureSessionVariableDirectory,
  sessionVariableDirectorySection,
  projectVariableDirectorySection,
  readVariables,
  lastRoundVariableChanges,
  lastRoundVariableValues,
  extractCardMvuVisibility,
  maskMvuStatDataForDisplay,
  validateMvuLimits,
} = await loadDshTavernDomainModules()

const runControllerTurn = createRunControllerTurn(compileMvuDerivedGraph)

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

test('跨日生理周期 (prev % 28) + 1 取模回绕，生理期自动切换保暖穿搭且 seededRandom 确定性可复现', () => {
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
  assert.match(run1.state.记忆与扩展.预留扩展.当前衣着简述, /加厚|保暖|羊毛袜|厚袜/, '生理期自动切换保暖居家穿搭')
  assert.deepEqual(run1.state, run2.state, '同一 seed 下跨日穿搭 100% 可复现')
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
  // +5 -> single-turn clamped to +3 -> *2 = +6 -> 22 + 6 = 28 -> stage cap 25
  assert.equal(res1.state.关系.好感度, 25)
  assert.equal(res1.state.关系.当前阶段任务.好感达标, true)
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
})

test('好感度单轮 [-8, +3] 限幅与阶段封顶（无每日 +5 封顶）：同日连续累加可突破 +5，且旧存档含 今日好感已涨=5 也能正常涨好感', async () => {
  // 1) Single-turn clamp: +8 -> +3; negative -6 preserved completely; -10 -> -8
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
  assert.equal('今日好感已涨' in clampedPos.state.系统门控, false)
  assert.equal('今日好感统计日' in clampedPos.state.系统门控, false)

  const preservedNeg = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: -6 }],
    storyText: '陈言敷衍冷漠地打断了她的话。',
  })
  assert.equal(preservedNeg.state.关系.好感度, 24, '负向增量 -6 应完整保留')

  const clampedNeg = runControllerTurn({
    baseline: base,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: -10 }],
    storyText: '陈言说了非常伤人的话。',
  })
  assert.equal(clampedNeg.state.关系.好感度, 22, '单轮负增量 -10 应被硬限幅为 -8')

  // 2) Same-day consecutive interactions: +3 -> +3 -> +2 = +8 (breaks past old +5 daily cap)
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

  const t2 = runControllerTurn({
    baseline: t1.state,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    storyText: '细心记住她喜欢的茶并泡了一杯。',
    turn: 2,
  })
  assert.equal(t2.state.关系.好感度, 36, '同日第 2 轮提交 +3 不再受每日 +5 封顶，应正常累计至 36')

  const t3 = runControllerTurn({
    baseline: t2.state,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 2 }],
    storyText: '继续顺手帮她整理画具。',
    turn: 3,
  })
  assert.equal(t3.state.关系.好感度, 38, '同日第 3 轮提交 +2 应正常累计至 38（同日总涨 +8）')

  // Still capped by stage cap (55)
  const nearCap = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '14:00' },
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 54, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const capRes = runControllerTurn({
    baseline: nearCap,
    llmOperations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    storyText: '一起完成了重要的插画收尾。',
    turn: 4,
  })
  assert.equal(capRes.state.关系.好感度, 55, '好感度仍严格受当前阶段上限 55 封顶')
  assert.ok(capRes.signals.some(s => s.includes('上限 55')))

  // 3) Legacy save with old 今日好感已涨=5 & 今日好感统计日=1 (like chat-mxq5d9no-5loiyy) continues gaining affection normally
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })
  const legacyQuotaSave = makeBaseline({
    时空: { 累计天数: 1, 当前时间: '18:00', 时段: '傍晚' },
    生理周期: { 周期天数: 10, 周期阶段: '卵泡期' },
    关系: { 好感度: 35, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
    系统门控: {
      应当注入时空: false,
      距上次时空注入轮数: 1,
      应当注入地点: false,
      今日好感已涨: 5,
      今日好感统计日: 1,
    },
  })
  const legacyGainRes = await mod.resumeVariables({
    operationId: 'op-legacy-quota-unlocked',
    chatId: 'c-legacy-quota',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-legacy-quota',
    turn: 4,
    messageId: 4,
    swipeId: 0,
    storyText: '傍晚认真听她分享画稿灵感并细心回应。',
    currentVariables: { stat_data: legacyQuotaSave },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'delta', path: '/stat_data/关系/好感度', value: 3 }],
    },
  })
  assert.equal(legacyGainRes.receipt.status, 'updated')
  assert.equal(legacyGainRes.variables.stat_data.关系.好感度, 38, '含旧键 今日好感已涨=5 的旧存档也能正常继续涨好感')

  // Cross-day on legacy save with old quota keys also succeeds without touching those legacy keys
  const legacyCross = runControllerTurn({
    baseline: { ...legacyQuotaSave, 时空: { ...legacyQuotaSave.时空, 当前时间: '23:50' } },
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 30 }],
    turn: 5,
  })
  assert.equal(legacyCross.state.时空.累计天数, 2)
  assert.equal('/系统门控/今日好感已涨' in legacyCross.codeDeltas, false)
  assert.equal('/系统门控/今日好感统计日' in legacyCross.codeDeltas, false)
  assert.equal('/系统门控/今日好感已涨' in legacyCross.tickSet, false)
  assert.equal('/系统门控/今日好感统计日' in legacyCross.tickSet, false)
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

test('禁止程序硬瞬移：林微位置仅由剧情/LLM更新，跨时段聊天保持同处一室', () => {
  // 1) 两人在开放厨房聊天，跨过 09:30 上午画稿时段，程序绝不擅自瞬移林微到客厅画架
  const kitchenChatBase = makeBaseline({
    时空: { 当前时间: '09:28', 主角位置: '开放厨房', 林微位置: '开放厨房', 林微在场状态: '同处一室' },
  })
  const acrossMorningSlot = runControllerTurn({
    baseline: kitchenChatBase,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 }],
  })
  assert.equal(acrossMorningSlot.state.时空.当前时间, '09:38')
  assert.equal(acrossMorningSlot.state.时空.林微位置, '开放厨房', '跨过 09:30 时段程序不得将林微瞬移回客厅画架')
  assert.equal(acrossMorningSlot.state.时空.林微在场状态, '同处一室', '同处一室状态必须保持')

  // 2) 继续推进跨过 13:30 午后咖啡馆时段，林微仍在开放厨房，依然不瞬移
  const acrossAfternoonSlot = runControllerTurn({
    baseline: {
      ...acrossMorningSlot.state,
      时空: { ...acrossMorningSlot.state.时空, 当前时间: '13:25' },
    },
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 }],
  })
  assert.equal(acrossAfternoonSlot.state.时空.当前时间, '13:35')
  assert.equal(acrossAfternoonSlot.state.时空.林微位置, '开放厨房', '跨过 13:30 时段也不得擅自瞬移林微')
  assert.equal(acrossAfternoonSlot.state.时空.林微在场状态, '同处一室')

  // 3) 仅当后台 LLM 明确更新 /时空/林微位置 时，位置与在场状态才随之变化
  const llmMoved = runControllerTurn({
    baseline: acrossMorningSlot.state,
    llmOperations: [
      { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 5 },
      { op: 'replace', path: '/stat_data/时空/林微位置', value: '客厅画架' },
    ],
  })
  assert.equal(llmMoved.state.时空.林微位置, '客厅画架')
  assert.equal(llmMoved.state.时空.林微在场状态, '各自独处')
})

test('世界书拆分校验：6 条纯中文 [mvu_update]、9 条纯中文门控条目、1 条极简插值条目与 6 条只读 [mvu_code]', () => {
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
      { comment: '02_[mvu_update] 关系与好感', enabled: true },
      { comment: '03a_[mvu_update] 阶段1软任务·破冰谈心', enabled: false },
      { comment: '03b_[mvu_update] 阶段2软任务·真诚安抚烦恼', enabled: false },
      { comment: '03c_[mvu_update] 阶段3软任务·正式告白回应', enabled: false },
      { comment: '04_[mvu_update] 当前衣着', enabled: true },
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

  assert.equal(dynamicWorldbookEntries.length, 10)
  const dynamicInCard = entries.filter(e => dynamicWorldbookEntries.some(d => d.comment === e.comment))
  assert.equal(dynamicInCard.length, 10)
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

  const timeSpaceEntry = dynamicInCard.find(e => e.comment === '[时空] 当前时空与在场')
  assert.ok(timeSpaceEntry, '[时空] 当前时空与在场 应存在')
  assert.equal(timeSpaceEntry.content.includes('应当注入'), false, '[时空] 当前时空与在场 不应包含外层 if 门控判断')
  assert.equal(
    dynamicInCard.some(e => e.comment === '[日程] 今日日程与去向'),
    false,
    '过时的 [日程] 今日日程与去向 世界书条目应已彻底移除',
  )

  assert.equal(codeList.length, 6)
  assert.deepEqual(
    codeList.map(e => e.comment),
    [
      '01_[mvu_code] 声明式派生变量依赖图 (DAG)',
      '02_[mvu_code] 时空推进与跨日穿搭',
      '03_[mvu_code] 好感动态封顶与阶段晋升',
      '04_[mvu_code] 世界书动态开关门控',
      '05_[mvu_code] 随身手机模块',
      '06_[mvu_code] 日程安排模块',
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

  // Ensure classification declaration separates non-derived codeOnly (5) + derived DAG (11) + coManaged (6)
  const extCls = card.data.extensions.dsh_tavern.mvuClassification
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 5)
  assert.equal(Object.keys(LINWEI_MVU_DERIVED).length, 11)
  assert.equal(LINWEI_MVU_CLASSIFICATION.coManaged.length, 6)
  assert.equal(LINWEI_MVU_CLASSIFICATION.coManaged.includes('/时空/林微位置'), false)
  const affectionRuleEntry = updateList.find(e => e.comment === '02_[mvu_update] 关系与好感')
  assert.ok(affectionRuleEntry.content.includes('默认 0 分制'))
  assert.ok(affectionRuleEntry.content.includes('-8 ~ +3'))
  assert.equal(affectionRuleEntry.content.includes('每日 +5'), false)
  const affectionCodeEntry = codeList.find(e => e.comment === '03_[mvu_code] 好感动态封顶与阶段晋升')
  assert.ok(affectionCodeEntry.content.includes('SINGLE_TURN_AFFECTION_MAX'))
  assert.equal(affectionCodeEntry.content.includes('DAILY_AFFECTION_GAIN_CAP'), false)
  assert.equal(affectionCodeEntry.content.includes('今日好感已涨'), false)
  const gateCodeEntry = codeList.find(e => e.comment === '04_[mvu_code] 世界书动态开关门控')
  assert.ok(gateCodeEntry.content.includes('foregroundHidden'))
  assert.ok(gateCodeEntry.content.includes('hideAllUpdatesFromForeground: true'))
  assert.ok(gateCodeEntry.content.includes('hideDirectoryFromForeground: true'))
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
  const apptCodeEntry = codeList.find(e => e.comment === '06_[mvu_code] 日程安排模块')
  assert.ok(apptCodeEntry.content.includes('edit'))
  assert.ok(apptCodeEntry.content.includes('reminder'))
  assert.ok(apptCodeEntry.content.includes('draft'))
  assert.equal(
    entries.some(e => e.comment === '世界观与四阶段关系设定'),
    false,
    'old static lorebook entry should be removed',
  )
})

test('纯程序门控 /系统门控/*：新局短对话静默、满 5 轮防遗忘、跨时段/地点变化/阶段晋升放行', () => {
  // 1) Normal short turn (default +2 min, same slot, same location) -> gates silent, gap increments
  let cur = makeBaseline({ 时空: { 累计天数: 1, 当前时间: '12:00', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' } })
  for (let i = 1; i <= 5; i++) {
    const res = runControllerTurn({ baseline: cur, llmOperations: [], turn: i })
    assert.equal(res.state.系统门控.应当注入时空, false, `quiet turn ${i} should silence time-space`)
    assert.equal(res.state.系统门控.应当注入地点, false, `quiet turn ${i} should silence locations`)
    assert.equal(res.state.系统门控.距上次时空注入轮数, i)
    cur = res.state
  }

  // 2) Next turn (prevGap === 5) triggers anti-forgetting time-space injection and resets gap
  const antiForget = runControllerTurn({ baseline: cur, llmOperations: [], turn: 6 })
  assert.equal(antiForget.state.系统门控.应当注入时空, true)
  assert.equal(antiForget.state.系统门控.距上次时空注入轮数, 0)
  assert.equal(antiForget.state.系统门控.应当注入地点, false)

  // 3) Explicit LLM move triggers location + time-space gates (while staying put keeps them silent)
  const beforeSwitch = makeBaseline({
    时空: { 当前时间: '13:25', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' },
    系统门控: { 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入地点: false },
  })
  const stayedPut = runControllerTurn({
    baseline: beforeSwitch,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 10 }],
  })
  assert.equal(stayedPut.state.时空.林微位置, '客厅画架')
  assert.equal(stayedPut.state.系统门控.应当注入地点, false)
  assert.equal(stayedPut.state.系统门控.应当注入时空, false)

  const movedByLlm = runControllerTurn({
    baseline: stayedPut.state,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/林微位置', value: '街角咖啡馆' }],
  })
  assert.equal(movedByLlm.state.系统门控.应当注入地点, true)
  assert.equal(movedByLlm.state.系统门控.应当注入时空, true)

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
    系统门控: { 应当注入时空: false, 距上次时空注入轮数: 1, 应当注入地点: false },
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
  delete legacyBaseline.经济
  delete legacyBaseline.物品去向
  assert.deepEqual(Object.keys(legacyBaseline), ['时空', '生理周期', '关系', '记忆与扩展'])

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
      系统门控: { 应当注入时空: true, 距上次时空注入轮数: 0, 应当注入地点: true },
    })
    const fg = resolveLinweiWorldbookGate({ stage: 'foreground', statData })
    assert.equal(fg['[阶段1] 陌生合租边界'], stageIdx === 1)
    assert.equal(fg['[阶段2] 渐渐熟络边界'], stageIdx === 2)
    assert.equal(fg['[阶段3] 心照不宣边界'], stageIdx === 3)
    assert.equal(fg['[阶段4] 正式恋爱边界'], stageIdx === 4)
    assert.equal(fg['[生理] 生理期体感'], false)
    assert.equal(fg['[生理] 经前敏感体感'], false)
    assert.equal(fg['[时空] 当前时空与在场'], true)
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

  // 3) Foreground: gate flags false -> time-space and all 3 locations off even at stage 4
  const fgMuted = resolveLinweiWorldbookGate({
    stage: 'foreground',
    statData: makeBaseline({
      关系: { 阶段索引: 4 },
      系统门控: { 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入地点: false },
    }),
  })
  assert.equal(fgMuted['[时空] 当前时空与在场'], false)
  assert.equal(fgMuted['[地点] 公寓与基础城市场景'], false)
  assert.equal(fgMuted['[地点] 街角咖啡馆'], false)
  assert.equal(fgMuted['[地点] 晚风游乐场'], false)

  // 4) Foreground: legacy chat without 系统门控 falls back to injecting time/locations
  const legacyStat = makeBaseline({ 关系: { 阶段索引: 2 } })
  delete legacyStat.系统门控
  const fgLegacy = resolveLinweiWorldbookGate({ stage: 'foreground', statData: legacyStat })
  assert.equal(fgLegacy['[时空] 当前时空与在场'], true)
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

test('1 条极简插值世界书条目（dsh-tavern 真实 server-template-runtime）：渲染零报错且插值准确（含旧存档兜底）', async t => {
  const timeSpaceEntry = dynamicWorldbookEntries.find(e => e.comment === '[时空] 当前时空与在场')
  assert.ok(timeSpaceEntry, '[时空] 当前时空与在场 should exist')

  const runtimeCandidates = [
    '/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/server-template-runtime.js',
    '/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/server-template-runtime.js',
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

  // 1) 同处一室
  const togetherState = makeBaseline({
    时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:00', 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架', 林微在场状态: '同处一室' },
  })
  const ts1 = await renderWithRealRuntime(timeSpaceEntry.content, togetherState)
  assert.match(ts1, /第 1 天 · 周一 12:00（午后）/)
  assert.match(ts1, /陈言在「客厅画架」，林微在「客厅画架」（同处一室）/)

  // 2) 各自独处
  const separateState = makeBaseline({
    时空: { 累计天数: 3, 星期: '周三', 当前时间: '15:10', 时段: '午后', 主角位置: '客厅沙发', 林微位置: '街角咖啡馆', 林微在场状态: '各自独处' },
  })
  const ts2 = await renderWithRealRuntime(timeSpaceEntry.content, separateState)
  assert.match(ts2, /第 3 天 · 周三 15:10（午后）/)
  assert.match(ts2, /陈言在「客厅沙发」，林微在「街角咖啡馆」（各自独处）/)
})

test('mvuVisibility unlisted：/系统门控/* 变更从变量更新回执与展示视图彻底隐藏，正常变量变更不受影响', async () => {
  const visCandidates = [
    '/Users/cf/Workspace/dsh-tavern/tavern-plugin/lib/domain/mvu-visibility.js',
    '/Users/cf/orca/workspaces/dsh-tavern/feat-mvu-three-tier-phase1/tavern-plugin/lib/domain/mvu-visibility.js',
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
  assert.ok(displayStat.时空 && displayStat.生理周期 && displayStat.关系 && displayStat.记忆与扩展)
  assert.equal('日程' in displayStat, false, '空壳 /日程 分组应已移除')
})

function makeMockSettlementRuntime(appliedLog = [], { strictReplace = false } = {}) {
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
        let missingParent = false
        for (const key of segs.slice(0, -1)) {
          if (!parent[key] || typeof parent[key] !== 'object') {
            if (strictReplace && op.op === 'replace') {
              missingParent = true
              break
            }
            parent[key] = {}
          }
          parent = parent[key]
        }
        if (missingParent) continue
        const last = segs.at(-1)
        if (strictReplace && op.op === 'replace' && !Object.hasOwn(parent, last)) {
          // 模拟真实 MVU 运行时：replace 目标路径不存在时跳过该命令（触发 audit 报错）
          continue
        }
        if (op.op === 'delta') {
          parent[last] = Number(((parent[last] || 0) + op.value).toPrecision(12))
        } else if (op.op === 'remove') {
          delete parent[last]
        } else {
          parent[last] = structuredClone(op.value)
        }
      }
      const validation = validate({ before: baselineVariables, after })
      const failed = validation.failures.length > 0
      return {
        variables: failed ? baselineVariables : after,
        validation,
        rejected: failed,
        retryable: failed,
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
  assert.equal(LINWEI_MVU_CLASSIFICATION.codeOnly.length, 5)
  for (const p of Object.keys(LINWEI_MVU_DERIVED)) {
    assert.equal(
      LINWEI_MVU_CLASSIFICATION.codeOnly.includes(p),
      false,
      `derived 目标路径 ${p} 不应在 classification.codeOnly 中重复声明`,
    )
  }

  const engineCtrl = makeEngineController()
  const graph = buildMvuDependencyGraph([engineCtrl], { classification: engineCtrl.classification })
  assert.equal(graph.order.length, 11)
  assert.equal(graph.controllers.length, 1)
  assert.equal(graph.controllers[0].derivedCount, 11)
  assert.equal(graph.controllers[0].hasDerive, false)

  // Verify topological invariants across all multi-hop chains
  const idx = p => graph.order.indexOf(p)
  assert.ok(idx('/生理周期/周期天数') < idx('/生理周期/周期阶段'))
  assert.ok(idx('/关系/阶段好感上限') < idx('/关系/当前阶段任务/好感达标'))
  assert.ok(idx('/时空/时段') < idx('/系统门控/应当注入时空'))
  assert.ok(idx('/时空/林微在场状态') < idx('/系统门控/应当注入时空'))
  assert.ok(idx('/系统门控/应当注入时空') < idx('/系统门控/距上次时空注入轮数'))

  // Verify auto-classification puts all 11 derived paths into codeOnly without clobbering coManaged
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
    时空: { 累计天数: 2, 星期: '周二', 当前时间: '23:50', 时段: '夜晚', 主角位置: '客厅沙发', 林微位置: '林微卧室', 林微在场状态: '已入睡' },
    生理周期: { 周期天数: 28, 周期阶段: '经前敏感' },
    关系: { 好感度: 20, 阶段索引: 1, 关系阶段: '陌生合租', 阶段好感上限: 25 },
    系统门控: { 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入地点: false },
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
  assert.equal(res.variables.stat_data.关系.好感度, 25, '经前敏感贴心关怀 ×2 后按阶段1上限25动态封顶')
  assert.equal(res.variables.stat_data.关系.当前阶段任务.好感达标, true)
  assert.equal(res.variables.stat_data.系统门控.应当注入时空, true)
  assert.equal(res.variables.stat_data.系统门控.距上次时空注入轮数, 0)
  assert.ok(res.receipt.derivedGraphEval, 'receipt 应包含 derivedGraphEval 摘要')
  assert.equal(res.receipt.derivedGraphEval.order.length, 11)
  assert.deepEqual(res.receipt.derivedGraphEval.skippedGuardPaths, [])
})

test('真实引擎 /force 跳过 tick 仅改累计天数=4、阶段索引=3、好感度=65：DAG 按拓扑顺序全链路联动并点亮世界书门控', async () => {
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })

  const base = makeBaseline({
    系统门控: { 应当注入时空: false, 距上次时空注入轮数: 2, 应当注入地点: false },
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
  assert.equal(s.关系.关系阶段, '心照不宣')
  assert.equal(s.关系.阶段好感上限, 80)
  assert.equal(s.关系.当前阶段任务.好感达标, false)
  assert.equal(s.系统门控.应当注入时空, true)
  assert.equal(s.系统门控.距上次时空注入轮数, 0)
  assert.equal(s.系统门控.应当注入地点, true)
  assert.equal(res.receipt.derivedGraphEval.order.length, 11)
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
  const gate2 = resolveLinweiWorldbookGate({ stage: 'foreground', statData: mixedForce.variables.stat_data })
  assert.equal(gate2['[生理] 生理期体感'], true)
  assert.equal(gate2['[生理] 经前敏感体感'], false)

  // Case 3: Legacy chat without 系统门控 under /force skips all 3 /系统门控/* nodes cleanly via when() guard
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
  assert.equal(legacyForce.receipt.derivedGraphEval.skippedGuardPaths.length, 3)
  for (const p of [
    '/系统门控/应当注入时空',
    '/系统门控/距上次时空注入轮数',
    '/系统门控/应当注入地点',
  ]) {
    assert.ok(legacyForce.receipt.derivedGraphEval.skippedGuardPaths.includes(p))
  }
})

test('真实引擎最终极简前台隔离（hideDirectoryFromForeground + hideAllUpdatesFromForeground + codeOnly/derived 默认隐身 + 2 条 foregroundHidden + /force 隐藏 unlisted）：0 目录、diff 回灌为 0 且不影响状态栏与后台结算', async () => {
  // 1) 插件注册项校验：hideAllUpdatesFromForeground: true、hideDirectoryFromForeground: true，foregroundHidden 仅保留 2 条非 codeOnly 路径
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
  assert.equal(registeredCtrl.hideDirectoryFromForeground, true)
  assert.equal(createLinweiMvuController().hideDirectoryFromForeground, true)
  assert.deepEqual(registeredCtrl.foregroundHidden, [
    '/时空/本轮经过分钟',
    '/时空/咖啡馆交流',
    '/物品去向',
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
  assert.equal(engineCtrl.hideDirectoryFromForeground, true)
  const policy = buildMvuForegroundPolicy({
    controllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
  })
  assert.ok(policy, '应成功构建林微卡前台可见性策略')
  assert.equal(policy.hideAllUpdates, true)
  const engineSupportsHideDirectory = typeof isDirectoryHiddenFromForeground === 'function'
  if (engineSupportsHideDirectory) {
    assert.equal(policy.hideDirectory, true, '新版引擎下 policy.hideDirectory 应为 true')
    assert.equal(isDirectoryHiddenFromForeground(policy), true)
  }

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

  const expectedLifestylePaths = [
    '/时空/主角位置',
    '/时空/林微位置',
    '/关系/好感度',
    '/记忆与扩展/预留扩展/当前衣着简述',
  ]
  const expectedDirPaths = [
    '/时空',
    '/时空/主角位置',
    '/时空/林微位置',
    '/关系',
    '/关系/好感度',
    '/记忆与扩展',
    '/记忆与扩展/预留扩展',
    '/记忆与扩展/预留扩展/当前衣着简述',
  ]

  const freshSession = makeSession('s-linwei-fg-fresh')
  const legacySession = makeSession('s-linwei-fg-legacy')
  ensureSessionVariableDirectory(legacySession, chat, null)
  const legacyRaw = sessionVariableDirectorySection(legacySession)
  assert.ok(legacyRaw.text.includes('生理周期'), '无 policy 冻结的旧目录原本包含生理周期')

  if (engineSupportsHideDirectory) {
    // 新版引擎（含 4a6d70ec4）：hideDirectoryFromForeground: true 时新局不冻结目录、旧存档投影返回 null（0 变量目录）
    assert.equal(
      ensureSessionVariableDirectory(freshSession, chat, policy),
      null,
      'hideDirectoryFromForeground: true 时新开局不应冻结 <variable_directory>',
    )
    assert.equal(sessionVariableDirectorySection(freshSession), null)
    assert.equal(
      projectVariableDirectorySection(legacyRaw, chat, policy),
      null,
      'hideDirectoryFromForeground: true 时旧存档目录投影必须返回 null（0 变量目录）',
    )
  } else {
    // 兼容当前尚未合入 4a6d70ec4 的 main 引擎：退化为目录投影精确仅保留 8 个纯生活资料叶字段及其容器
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
    const projected = projectVariableDirectorySection(legacyRaw, chat, policy)
    assert.ok(projected)
    assert.deepEqual(
      extractDirPaths(projected.text),
      expectedDirPaths,
      '旧存档目录投影后也必须精确仅保留 8 个纯生活资料叶字段及其容器',
    )
  }

  // 3) tavern_read_variables：6 个生活资料字段全部可读；所有 codeOnly / derived / foregroundHidden 路径全部拒绝读取
  const rootList = readVariables(chat, { action: 'list' }, { foregroundPolicy: policy })
  assert.deepEqual(rootList.entries.map(e => e.path), ['/时空', '/关系', '/记忆与扩展'])
  assert.equal(isSubtreeHiddenFromForeground(policy, '/生理周期', statData.生理周期, statData), true, '全派生子树 /生理周期 应自动整棵隐藏')
  assert.equal(isSubtreeHiddenFromForeground(policy, '/系统门控', statData.系统门控, statData), true, '/系统门控 应整棵隐藏')

  for (const visiblePath of expectedLifestylePaths) {
    const res = readVariables(chat, { action: 'read', path: visiblePath }, { foregroundPolicy: policy })
    assert.equal(res.found, true, `tavern_read_variables 应可正常查阅生活资料 ${visiblePath}`)
  }

  for (const query of ['生理', '门控', '累计天数', '当前时间', '经过分钟', '关系阶段', '阶段索引', '好感上限', '阶段任务', '破冰', '安抚', '告白']) {
    const res = readVariables(chat, { action: 'search', query }, { foregroundPolicy: policy })
    assert.deepEqual(res.entries, [], `search("${query}") 不应命中任何隐藏、codeOnly 或 derived 路径`)
  }
  const hiddenReadTargets = [
    '/生理周期',
    '/生理周期/周期天数',
    '/生理周期/周期阶段',
    '/系统门控',
    '/系统门控/应当注入时空',
    '/时空/累计天数',
    '/时空/当前时间',
    '/时空/本轮经过分钟',
    '/时空/星期',
    '/时空/时段',
    '/时空/林微在场状态',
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
    readVariables(chat, { action: 'read', path: '/关系' }, { foregroundPolicy: policy }).entries.map(e => e.path),
    ['/关系/好感度'],
  )

  // 4) 前台变量变更 diff 回灌彻底关闭（0 Token）：即便生活资料与好感度变化也不再回灌 diff
  const beforeStat = makeBaseline()
  const afterMixed = makeBaseline({
    时空: { 当前时间: '12:15', 本轮经过分钟: 15, 主角位置: '客厅沙发', 林微位置: '客厅沙发' },
    生理周期: { 周期天数: 28, 周期阶段: '经前敏感' },
    关系: {
      好感度: 17,
      阶段好感上限: 55,
      当前阶段任务: { 好感达标: false, 破冰谈心: true, 咖啡馆偶遇或约会: false, 真诚安抚烦恼: false, 正式告白回应: false },
    },
    系统门控: { 距上次时空注入轮数: 1 },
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
  assert.equal(forcePromptText.includes('应当注入时空'), false, '/force 后台提示词快照不应暴露 unlisted 的 应当注入时空')
  assert.equal(forcePromptText.includes('距上次时空注入轮数'), false, '/force 后台提示词快照不应暴露 unlisted 的 距上次时空注入轮数')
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
    storyText: '调试改累计天数=4，同时尝试改 unlisted 门控字段。',
    currentVariables: { stat_data: makeBaseline() },
    mvuControllers: [engineCtrl],
    mvuVisibility: card.data.extensions.dsh_tavern.mvuVisibility,
    debugDirective: { instruction: '累计天数=4', mode: 'force', forceBypass: true },
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/累计天数', value: 4 },
        { op: 'replace', path: '/stat_data/系统门控/距上次时空注入轮数', value: 99 },
        { op: 'replace', path: '/stat_data/系统门控/应当注入时空', value: false },
      ],
    },
  })
  assert.equal(forceUnlistedWrite.variables.stat_data.时空.累计天数, 4)
  assert.equal(forceUnlistedWrite.variables.stat_data.系统门控.距上次时空注入轮数, 0, '/force 下 unlisted 门控字段 距上次时空注入轮数 不可被后台直改')
  assert.equal(forceUnlistedWrite.variables.stat_data.系统门控.应当注入时空, true, '/force 下 unlisted 门控字段 应当注入时空 不可被后台直改')

  // 6) 玩家状态栏渲染（mvu-plugin/client.js）与正常后台结算完全不受影响
  const displayStat = maskMvuStatDataForDisplay(statData, cardVisibility)
  assert.equal('系统门控' in displayStat, false, 'mvuVisibility unlisted 仅隐藏系统门控')
  assert.equal(displayStat.生理周期.周期天数, 27, '状态栏展示视图完整保留生理周期')
  assert.equal(displayStat.生理周期.周期阶段, '经前敏感')
  assert.equal(displayStat.关系.阶段索引, 1)
  assert.equal(displayStat.关系.阶段好感上限, 25, '状态栏展示视图完整保留阶段好感上限')
  assert.equal(displayStat.关系.当前阶段任务.破冰谈心, false, '状态栏展示视图完整保留当前阶段任务')

  const clientJs = readFileSync(new URL('../mvu-plugin/client.js', import.meta.url), 'utf8')
  assert.ok(clientJs.includes('data.生理周期') && clientJs.includes('rel.阶段好感上限') && clientJs.includes('rel.当前阶段任务'))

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
})

// ==================== 随身手机模块单测 ====================

test('第 2 号备选开场白（午后手机开局）：alternate_greetings 结构、无微信引用污染、initvar 与 DAG/作息完全自洽', () => {
  const card = buildMvuCard()
  assert.ok(Array.isArray(card.data.alternate_greetings), 'alternate_greetings 应为数组')
  assert.equal(card.data.alternate_greetings.length, 5)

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
  assert.equal(parsedInit.时空.林微在场状态, '各自独处')
  assert.equal('是否同处一室' in parsedInit.时空, false)
  assert.equal('日程' in parsedInit, false)
  assert.equal(parsedInit.关系.好感度, 22)
  assert.equal(parsedInit.关系.阶段索引, 1)
  assert.equal(parsedInit.关系.关系阶段, '陌生合租')
  assert.equal('今日好感已涨' in parsedInit.系统门控, false)
  assert.equal('今日好感统计日' in parsedInit.系统门控, false)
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
  assert.equal(turn1.state.时空.林微在场状态, '各自独处')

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

test('第 3 号备选开场白（周五 11:35 · 时空日程约定测试）：无微信引用污染、initvar 与 DAG/阶段/生理期完全自洽', () => {
  const card = buildMvuCard()
  assert.equal(card.data.alternate_greetings.length, 5)

  // 校验第 1 号与第 2 号 100% 保持原样
  assert.match(card.data.first_mes, /^正午的阳光洒在客厅布艺沙发上/)
  assert.equal(card.data.alternate_greetings[0], afternoonPhoneGreeting)

  const alt3 = card.data.alternate_greetings[1]
  assert.equal(alt3, fridayScheduleGreeting)
  assert.doesNotMatch(alt3, />\s*\*\*林微（微信）\*\*[：:]/, '严禁在开场白正文写死微信引用块范例')
  assert.doesNotMatch(fridayScheduleGreetingBody, /林微（微信）|微信[：:]\s*[「“]/, '开场白正文不得出现手写微信对话范例')
  assert.doesNotMatch(fridayScheduleGreetingBody, /按之前说好的|江边.*散步|一起吃午饭/, '第 3 号开场白正文不应把午饭/散步写成已敲定的预置约定')

  const initMatch = /<initvar>\s*([\s\S]*?)\s*<\/initvar>/i.exec(alt3)
  assert.ok(initMatch, '第 3 号备选开场白末尾应附带 <initvar> 块')
  const parsedInit = JSON.parse(initMatch[1])
  assert.deepEqual(parsedInit, fridayScheduleInitialVariables)
  assert.equal(parsedInit.时空.累计天数, 5)
  assert.equal(parsedInit.时空.星期, '周五')
  assert.equal(parsedInit.时空.当前时间, '11:35')
  assert.equal(parsedInit.时空.时段, '午后')
  assert.equal(parsedInit.时空.主角位置, '客厅画架')
  assert.equal(parsedInit.时空.林微位置, '客厅画架')
  assert.equal(parsedInit.时空.林微在场状态, '同处一室')
  assert.equal('是否同处一室' in parsedInit.时空, false)
  assert.equal('日程' in parsedInit, false)
  assert.equal(parsedInit.生理周期.周期天数, 10, '第 3 号开场白应为非经期第 10 天（卵泡期）')
  assert.equal(parsedInit.生理周期.周期阶段, '卵泡期')
  assert.equal('体感状态' in parsedInit.生理周期, false)
  assert.equal(parsedInit.关系.好感度, 28)
  assert.equal(parsedInit.关系.阶段索引, 2)
  assert.equal(parsedInit.关系.关系阶段, '渐渐熟络')
  assert.equal(parsedInit.关系.阶段好感上限, 55)
  assert.equal('今日好感已涨' in parsedInit.系统门控, false)
  assert.equal('今日好感统计日' in parsedInit.系统门控, false)
  assert.equal(parsedInit.$meta?.visibility?.['/系统门控'], 'unlisted')

  // 跑一轮常规对话（默认 +2 分钟 -> 11:37）校验与 DAG 100% 自洽（不回退为生理期第 3 天）
  const turn1 = runControllerTurn({
    baseline: parsedInit,
    llmOperations: [],
    storyText: '两人在客厅聊起中午吃什么。',
  })
  assert.equal(turn1.state.时空.累计天数, 5)
  assert.equal(turn1.state.时空.星期, '周五')
  assert.equal(turn1.state.时空.当前时间, '11:37')
  assert.equal(turn1.state.生理周期.周期天数, 10, '同日推进后周期天数应保持第 10 天，绝不被重置为生理期第 3 天')
  assert.equal(turn1.state.生理周期.周期阶段, '卵泡期')
  assert.equal(turn1.state.关系.阶段索引, 2)
  assert.equal(turn1.state.关系.阶段好感上限, 55)

  // 跨日到第 6 天（周六）后周期天数递增为 11（仍为卵泡期）
  const crossDay = runControllerTurn({
    baseline: { ...parsedInit, 时空: { ...parsedInit.时空, 当前时间: '23:50' } },
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 20 }],
    storyText: '晚安入睡，迎来周六。',
  })
  assert.equal(crossDay.state.时空.累计天数, 6)
  assert.equal(crossDay.state.时空.星期, '周六')
  assert.equal(crossDay.state.生理周期.周期天数, 11)
  assert.equal(crossDay.state.生理周期.周期阶段, '卵泡期')

  // detectLinweiOpeningPreset 精准识别第 3 号开场白
  assert.equal(detectLinweiOpeningPreset({ openingId: 'alternate:1' }), OPENING_PRESET_FRIDAY_SCHEDULE)
  assert.equal(detectLinweiOpeningPreset({ greetingIndex: 2 }), OPENING_PRESET_FRIDAY_SCHEDULE)
  assert.equal(detectLinweiOpeningPreset({ text: fridayScheduleGreetingBody }), OPENING_PRESET_FRIDAY_SCHEDULE)
  assert.equal(detectLinweiOpeningPreset({ rawText: alt3 }), OPENING_PRESET_FRIDAY_SCHEDULE)
  assert.equal(detectLinweiOpeningPreset({ statData: parsedInit }), OPENING_PRESET_FRIDAY_SCHEDULE)
  assert.deepEqual(
    buildFridayScheduleInitialVariables(initialVariables),
    fridayScheduleInitialVariables,
  )
})

test('全部开场白 <initvar> 与初始变量递归校验：所有字段均严格落在 $meta.limits 合法枚举/数值范围内且与时段派生一致', () => {
  const card = buildMvuCard()

  function assertNodeLimits(node, pathPrefix = '') {
    if (!node || typeof node !== 'object' || Array.isArray(node)) return
    const limits = node.$meta?.limits
    if (limits && typeof limits === 'object') {
      const wildcard = limits['*']
      for (const [key, value] of Object.entries(node)) {
        if (key === '$meta') continue
        const rule = Object.hasOwn(limits, key) ? limits[key] : wildcard
        if (!rule || typeof rule !== 'object') continue
        const fullPath = `${pathPrefix}/${key}`
        if (Array.isArray(rule.values)) {
          assert.ok(
            rule.values.includes(value),
            `${fullPath} 的值 ${JSON.stringify(value)} 不在合法枚举 ${JSON.stringify(rule.values)} 内`,
          )
        }
        if (rule.integer) {
          assert.equal(Number.isInteger(value), true, `${fullPath} 必须为整数，实际为 ${JSON.stringify(value)}`)
        }
        if (typeof rule.min === 'number') {
          assert.ok(value >= rule.min, `${fullPath} 的值 ${value} 小于下限 ${rule.min}`)
        }
        if (typeof rule.max === 'number') {
          assert.ok(value <= rule.max, `${fullPath} 的值 ${value} 大于上限 ${rule.max}`)
        }
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === '$meta') continue
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        assertNodeLimits(value, `${pathPrefix}/${key}`)
      }
    }
  }

  // 1) 主开场白（使用世界书 [initvar] initialVariables）
  assert.equal(initialVariables.$meta?.strictSet, true, '[primary] initialVariables.$meta.strictSet 必须为 true，防止 MVU 将 2 元素数组误判为 ValueWithDescription')
  assertNodeLimits(initialVariables, '[primary]')
  assert.equal(
    initialVariables.时空.时段,
    LINWEI_MVU_DERIVED['/时空/时段'].compute({ get: () => initialVariables.时空.当前时间 }),
  )

  // 2) 遍历所有备选开场白（alternate_greetings）的 <initvar>
  const allGreetings = [card.data.first_mes, ...(card.data.alternate_greetings || [])]
  for (let i = 0; i < allGreetings.length; i += 1) {
    const match = /<initvar>\s*([\s\S]*?)\s*<\/initvar>/i.exec(String(allGreetings[i] || ''))
    if (!match) continue
    const parsed = JSON.parse(match[1])
    assert.equal(parsed.$meta?.strictSet, true, `[greeting:${i}] $meta.strictSet 必须为 true`)
    assertNodeLimits(parsed, `[greeting:${i}]`)
    assert.equal(
      parsed.时空.时段,
      LINWEI_MVU_DERIVED['/时空/时段'].compute({ get: () => parsed.时空.当前时间 }),
      `[greeting:${i}] 时段必须与 LINWEI_MVU_DERIVED['/时空/时段'] 精确一致`,
    )
  }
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

  // 5) 提示词规范校验：01_[mvu_update] 时空与移动 明确说明仅本轮、自动归零、用 set、严禁累加、快进时间差
  const timeRuleEntry = mvuUpdateEntries.find(e => e.comment === '01_[mvu_update] 时空与移动')
  assert.ok(timeRuleEntry)
  assert.match(timeRuleEntry.content, /本轮实际消耗的整数分钟数/)
  assert.match(timeRuleEntry.content, /自动归零/)
  assert.match(timeRuleEntry.content, /set/)
  assert.match(timeRuleEntry.content, /严禁累加历史值/)
  assert.match(timeRuleEntry.content, /剧情快进\/时间跳跃/)
  assert.match(timeRuleEntry.content, /真实分钟差/)
  assert.match(timeRuleEntry.content, /非线性流逝/)
  assert.match(timeRuleEntry.content, /2880/)
})

test('真实引擎按原始耗时跨夜和跨月结算，开场白暂存字段的 limits 保持兼容', async () => {
  // 1) 3 个开场白的初始变量与卡片内 <initvar> 均将 /时空/本轮经过分钟 上限设为 2880
  const expectedLimit = { min: 0, max: 2880, integer: true, clamp: true }
  assert.deepEqual(initialVariables.时空.$meta.limits.本轮经过分钟, expectedLimit)
  assert.deepEqual(afternoonPhoneInitialVariables.时空.$meta.limits.本轮经过分钟, expectedLimit)
  assert.deepEqual(fridayScheduleInitialVariables.时空.$meta.limits.本轮经过分钟, expectedLimit)

  const card = buildMvuCard()
  const initEntry = card.data.character_book.entries.find(e => e.comment === '[initvar]同居女友初始变量')
  assert.deepEqual(JSON.parse(initEntry.content).时空.$meta.limits.本轮经过分钟, expectedLimit)
  for (const altGreeting of card.data.alternate_greetings) {
    const match = /<initvar>\s*([\s\S]*?)\s*<\/initvar>/.exec(altGreeting)
    assert.ok(match, '备选开场白应包含 <initvar>')
    const parsed = JSON.parse(match[1])
    assert.deepEqual(parsed.时空.$meta.limits.本轮经过分钟, expectedLimit)
  }

  // 2) 从晚上 21:00 自然翻篇至次日下午 14:00（1020 分钟 > 旧上限 720）：不被截断，精确跨天至次日 14:00
  const nightBase = makeBaseline({
    时空: { 累计天数: 1, 星期: '周一', 当前时间: '21:00', 本轮经过分钟: 0, 时段: '夜晚' },
    生理周期: { 周期天数: 27, 周期阶段: '经前敏感' },
  })
  const crossOvernight = runControllerTurn({
    baseline: nightBase,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 1020 }],
    turn: 12,
  })
  assert.equal(crossOvernight.state.时空.累计天数, 2)
  assert.equal(crossOvernight.state.时空.星期, '周二')
  assert.equal(crossOvernight.state.时空.当前时间, '14:00')
  assert.equal(crossOvernight.state.时空.时段, '午后')
  assert.equal(crossOvernight.state.时空.本轮经过分钟, 0)
  assert.equal(crossOvernight.state.生理周期.周期天数, 28)

  // 3) 真实 MVU 结算引擎按原始提议推进时间，暂存字段仍归零。
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })
  const baseWithLimits = structuredClone(initialVariables)
  baseWithLimits.时空.累计天数 = 1
  baseWithLimits.时空.当前时间 = '21:00'
  baseWithLimits.时空.时段 = '夜晚'

  const settled1020 = await mod.resumeVariables({
    operationId: 'op-nonlinear-1020',
    chatId: 'c-nonlinear-1020',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-nonlinear-1020',
    turn: 3,
    messageId: 3,
    swipeId: 0,
    storyText: '夜色渐深，两人各自道别休息，转眼到了第二天下午两点。',
    currentVariables: { stat_data: baseWithLimits },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 1020 }],
    },
  })
  assert.equal(settled1020.receipt.status, 'updated')
  assert.equal(settled1020.variables.stat_data.时空.累计天数, 2)
  assert.equal(settled1020.variables.stat_data.时空.当前时间, '14:00')
  assert.equal(settled1020.variables.stat_data.时空.时段, '午后')
  assert.equal(settled1020.variables.stat_data.时空.本轮经过分钟, 0)

  const fastForward = await mod.resumeVariables({
    operationId: 'op-payroll-fast-forward',
    chatId: 'c-nonlinear-1020',
    branchId: 'main',
    basedOnRevision: 2,
    sessionId: 's-nonlinear-1020',
    turn: 4,
    messageId: 4,
    swipeId: 0,
    storyText: '转眼已是第七十一天下午两点。',
    currentVariables: settled1020.variables,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 69 * 1440 }],
    },
  })
  assert.equal(fastForward.receipt.status, 'updated')
  const updated = fastForward.variables.stat_data
  assert.equal(updated.时空.累计天数, 71)
  assert.equal(updated.时空.当前时间, '14:00')
  assert.equal(updated.时空.本轮经过分钟, 0)
  assert.equal(updated.经济.余额分, baseWithLimits.经济.余额分 + 4_500_000)
  assert.deepEqual(updated.经济.工资.lastCredit, { turn: 4, firstMonth: 1, count: 3, calendar: 'gregorian' })
})

test('彻底移除 /记忆与扩展/最近事件 且保持旧存档向后兼容', () => {
  // 1) 初始变量与第 2 号开场白初始变量均不包含 最近事件
  assert.equal(Object.hasOwn(initialVariables.记忆与扩展, '最近事件'), false)
  assert.equal(Object.hasOwn(initialVariables.记忆与扩展.$meta?.classification || {}, '最近事件'), false)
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

test('分段回滚回归：同批 mvu_submit_update 其他字段报错触发 segmented 回滚后，本轮经过分钟=580 仍留在 kept 中并精确推进时间', async () => {
  const engineCtrl = makeEngineController()
  const baseWithLimits = structuredClone(fridayScheduleInitialVariables)
  baseWithLimits.时空.当前时间 = '11:50'
  baseWithLimits.时空.本轮经过分钟 = 0
  baseWithLimits.记忆与扩展.预留扩展.$meta.limits = {
    当前衣着简述: { values: [baseWithLimits.记忆与扩展.预留扩展.当前衣着简述, '暖白针织家居服'] },
  }

  const feedbacks = []
  const mod = createMvuSettlementModule({
    model: {
      async run({ onToolCall }) {
        // Attempt 1: 同时提交 本轮经过分钟=580 与触发 limits 拒收的字段 -> 触发分段回滚
        const fb1 = JSON.parse(
          await onToolCall({
            name: 'mvu_submit_update',
            arguments: {
              operations: [
                { op: 'replace', path: '/stat_data/时空/本轮经过分钟', valueJson: '580' },
                { op: 'replace', path: '/stat_data/记忆与扩展/预留扩展/当前衣着简述', valueJson: JSON.stringify('不存在的衣着') },
              ],
            },
          }),
        )
        feedbacks.push(fb1)
        // Attempt 2: 模型按引擎指引仅重交被拒字段，不再重交 本轮经过分钟
        const fb2 = JSON.parse(
          await onToolCall({
            name: 'mvu_submit_update',
            arguments: {
              operations: [
                { op: 'replace', path: '/stat_data/记忆与扩展/预留扩展/当前衣着简述', valueJson: JSON.stringify('暖白针织家居服') },
              ],
            },
          }),
        )
        feedbacks.push(fb2)
        return { text: '' }
      },
    },
    runtime: makeMockSettlementRuntime(),
  })

  const settled = await mod.settleVariables({
    operationId: 'op-segmented-elapsed-580',
    chatId: 'c-seg-elapsed',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-seg-elapsed',
    turn: 7,
    messageId: 7,
    swipeId: 0,
    storyText: '整个下午画画忘了时间，一直画到晚上九点半。',
    currentVariables: { stat_data: baseWithLimits },
    variableLimits: validateMvuLimits(baseWithLimits).normalized,
    mvuControllers: [engineCtrl],
  })

  assert.equal(feedbacks.length, 2)
  assert.equal(feedbacks[0].ok, false)
  assert.equal(feedbacks[0].segmented, true, 'Attempt 1 应触发 segmented 分段回滚')
  assert.equal(feedbacks[0].rolledBack, true)
  assert.ok(
    feedbacks[0].kept.includes('/stat_data/时空/本轮经过分钟'),
    `本轮经过分钟必须进入 kept 避免重交时蒸发，实际 kept=${JSON.stringify(feedbacks[0].kept)}`,
  )
  assert.equal(feedbacks[1].ok, true, 'Attempt 2 仅重交修正字段应成功')
  assert.equal(settled.receipt.status, 'updated')
  assert.deepEqual(settled.receipt.failures, [])
  assert.equal(settled.variables.stat_data.时空.当前时间, '21:30', '11:50 + 580 分钟应精确推进到 21:30，绝不蒸发回退为 +2m')
  assert.equal(settled.variables.stat_data.时空.本轮经过分钟, 0, '推进后本轮经过分钟必须归零')
  assert.equal(settled.variables.stat_data.记忆与扩展.预留扩展.当前衣着简述, '暖白针织家居服')
})

test('彻底移除 /关系/林微心境、/记忆与扩展/关键记忆 与「外出」固定地点，且旧存档兼容不报错', async () => {
  const card = buildMvuCard()
  for (const vars of [initialVariables, afternoonPhoneInitialVariables, fridayScheduleInitialVariables]) {
    assert.equal('林微心境' in vars.关系, false, '/关系/林微心境 应已彻底移除')
    assert.equal('林微心境' in (vars.关系.$meta?.limits || {}), false, '$meta.limits 不应残留林微心境')
    assert.equal('林微心境' in (vars.关系.$meta?.classification || {}), false, '$meta.classification 不应残留林微心境')
    assert.equal('关键记忆' in vars.记忆与扩展, false, '/记忆与扩展/关键记忆 应已彻底移除')
    assert.equal('主角位置' in (vars.时空.$meta?.limits || {}), false, '/时空/主角位置 不应再有封闭枚举 limits')
    assert.equal('林微位置' in (vars.时空.$meta?.limits || {}), false, '/时空/林微位置 不应再有封闭枚举 limits')
    assert.ok(vars.记忆与扩展.预留扩展?.当前衣着简述, '当前衣着简述应保留')
  }
  assert.equal(VALID_SCENE_LOCATIONS.includes('外出'), false, 'VALID_SCENE_LOCATIONS 不应包含「外出」')

  for (const entry of mvuUpdateEntries) {
    assert.equal(entry.content.includes('林微心境'), false, `${entry.comment} 不应提及林微心境`)
    assert.equal(entry.content.includes('关键记忆'), false, `${entry.comment} 不应提及关键记忆`)
    assert.equal(entry.content.includes('外出'), false, `${entry.comment} 不应提及「外出」地点`)
  }
  const outfitRuleEntry = mvuUpdateEntries.find(e => e.comment === '04_[mvu_update] 当前衣着')
  assert.ok(outfitRuleEntry)
  assert.match(outfitRuleEntry.content, /当前衣着简述/)

  // 旧存档兼容：stat_data 中仍保留旧版 林微心境 与 关键记忆 字段时，真实结算引擎零报错运行
  const legacyStat = makeBaseline({
    关系: { 林微心境: '放松温和' },
    记忆与扩展: {
      关键记忆: ['初见合租：第1天12:00在客厅画架旁初次对作息'],
      预留扩展: { 当前衣着简述: '奶白针织开衫' },
    },
  })
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(),
  })
  const legacyRes = await mod.resumeVariables({
    operationId: 'op-legacy-mood-mem-compat',
    chatId: 'c-legacy-mood-mem',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-legacy-mood-mem',
    turn: 2,
    messageId: 2,
    swipeId: 0,
    storyText: '两人一起去市立美术馆看画展。',
    currentVariables: { stat_data: legacyStat },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 30 },
        { op: 'replace', path: '/stat_data/时空/主角位置', value: '市立美术馆' },
        { op: 'replace', path: '/stat_data/时空/林微位置', value: '市立美术馆' },
      ],
    },
  })
  assert.equal(legacyRes.receipt.status, 'updated')
  assert.deepEqual(legacyRes.receipt.failures, [])
  assert.equal(legacyRes.variables.stat_data.时空.当前时间, '12:30')
  assert.equal(legacyRes.variables.stat_data.时空.主角位置, '市立美术馆')
  assert.equal(legacyRes.variables.stat_data.时空.林微位置, '市立美术馆')
  assert.equal(legacyRes.variables.stat_data.时空.林微在场状态, '同处一室')

  // 确认世界书 [initvar] 与两个备选开场白 <initvar> 均不含已删除字段
  const initEntry = card.data.character_book.entries.find(e => e.comment === '[initvar]同居女友初始变量')
  assert.ok(initEntry)
  assert.equal(initEntry.content.includes('林微心境'), false)
  assert.equal(initEntry.content.includes('关键记忆'), false)
  assert.equal(initEntry.content.includes('"外出"'), false)
  for (const g of card.data.alternate_greetings) {
    assert.equal(g.includes('林微心境'), false)
    assert.equal(g.includes('关键记忆'), false)
    assert.equal(g.includes('"外出"'), false)
  }
})

test('角色描述与全局场景回归：固定男主「陈言」、保留玩家选择、不含 {{user}} 替换冲突病句，且清空卡片级 scenario', () => {
  const card = buildMvuCard()
  const desc = card.data.description
  assert.match(desc, /玩家扮演男主角「陈言」/)
  assert.match(desc, /陈言的发言与行动由玩家决定/)
  assert.doesNotMatch(desc, /\{\{user\}\}\s*扮演/, '禁止出现 {{user}} 扮演，避免替换为默认「你」后与前文冲突')
  assert.doesNotMatch(desc, /代替\s*\{\{user\}\}/, '禁止出现代替{{user}}，避免替换为默认「你」后语义冲突')
  const { mes_example, ...cardFields } = card.data
  assert.doesNotMatch(JSON.stringify(cardFields), /\{\{user\}\}/, '玩家占位符仅用于示例对话的发言者标签')
  assert.match(mes_example, /^<START>\n\{\{user\}\}: /)
  assert.equal(card.data.scenario, '', '卡片级 scenario 应清空，避免覆盖开场 2/3 的多日时空设定')
})

test('全量变量精简审计回归：8 个冗余/过时变量与空壳 /日程 分组彻底移除，且旧存档向后兼容不报错', () => {
  for (const vars of [initialVariables, afternoonPhoneInitialVariables, fridayScheduleInitialVariables]) {
    assert.equal('日程' in vars, false, '空壳 /日程 分组应已移除')
    assert.equal('是否同处一室' in vars.时空, false, '/时空/是否同处一室 应已移除')
    assert.ok('林微在场状态' in vars.时空, '/时空/林微在场状态 应保留')
    assert.equal('体感状态' in vars.生理周期, false, '/生理周期/体感状态 应已移除')
    assert.equal('待办约定' in vars.记忆与扩展.预留扩展, false, '/记忆与扩展/预留扩展/待办约定 应已移除')
    assert.equal('时空注入计数' in vars.系统门控, false, '/系统门控/时空注入计数 应已移除')
    assert.equal('应当注入日程' in vars.系统门控, false, '/系统门控/应当注入日程 应已移除')
    assert.equal('今日好感已涨' in vars.系统门控, false, '/系统门控/今日好感已涨 应已移除')
    assert.equal('今日好感统计日' in vars.系统门控, false, '/系统门控/今日好感统计日 应已移除')
  }

  // 旧存档兼容：包含已被删的旧字段时，运行 tick + derived DAG + worldbookGate 均不报错
  const legacySave = {
    ...makeBaseline(),
    时空: {
      ...makeBaseline().时空,
      是否同处一室: true,
    },
    日程: {
      今日作息概要: '09:30-13:30 客厅画架赶插画商稿',
      林微当前去向: '在客厅画架旁赶插画商稿',
      林微在场状态: '同处一室',
      陪伴延后说明: '旧存档遗留说明',
    },
    生理周期: {
      ...makeBaseline().生理周期,
      体感状态: '情绪略微脆弱，更需要温柔倾听',
    },
    记忆与扩展: {
      关键记忆: ['初见合租'],
      预留扩展: {
        当前衣着简述: '奶白针织开衫',
        待办约定: '旧版待办',
      },
    },
    系统门控: {
      ...makeBaseline().系统门控,
      时空注入计数: 3,
      应当注入日程: false,
    },
  }
  const res = runControllerTurn({
    baseline: legacySave,
    llmOperations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 15 }],
  })
  assert.equal(res.state.时空.当前时间, '12:15')
  assert.equal(res.state.时空.林微在场状态, '同处一室')
  const gate = resolveLinweiWorldbookGate({ stage: 'foreground', statData: res.state })
  assert.equal(typeof gate['[时空] 当前时空与在场'], 'boolean')
})

test('真实引擎旧存档无缝迁移回归：旧 stat_data 缺少 /时空/林微在场状态（仅含旧 /日程/林微在场状态）时 tick 先发 add 补建，零报错且后续轮次正常派生', async () => {
  const appliedLog = []
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(appliedLog, { strictReplace: true }),
  })

  // 构造真实精简前旧存档：stat_data.时空 无 林微在场状态（仅有旧 是否同处一室 与 日程.林微在场状态）
  const legacyStatData = makeBaseline({
    时空: { 累计天数: 1, 星期: '周一', 当前时间: '12:10', 本轮经过分钟: 0, 时段: '午后', 主角位置: '客厅画架', 林微位置: '客厅画架' },
  })
  delete legacyStatData.时空.林微在场状态
  legacyStatData.时空.是否同处一室 = true
  legacyStatData.日程 = {
    今日作息概要: '09:30-13:30 客厅画架赶插画商稿',
    林微当前去向: '在客厅画架旁赶插画商稿',
    林微在场状态: '同处一室',
    陪伴延后说明: '无',
  }
  assert.equal(Object.hasOwn(legacyStatData.时空, '林微在场状态'), false)

  // 第 1 轮：tick 通过 add op 补建 /时空/林微在场状态，严格 MVU 运行时零报错且不触发 audit 失败
  const res1 = await mod.resumeVariables({
    operationId: 'op-legacy-presence-migrate-1',
    chatId: 'chat-legacy-migrate',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-legacy-migrate',
    turn: 5,
    messageId: 5,
    swipeId: 0,
    storyText: '两人在客厅画架旁继续聊着插画草稿。',
    currentVariables: { stat_data: legacyStatData },
    mvuControllers: [engineCtrl],
    submission: {
      operations: [{ op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 5 }],
    },
  })

  assert.equal(res1.receipt.status, 'updated', '旧存档首轮迁移应成功 updated，绝不报 error/partial')
  assert.equal(res1.receipt.failures?.length || 0, 0, '旧存档首轮迁移不得触发任何 audit 失败')
  assert.equal(res1.variables.stat_data.时空.当前时间, '12:15')
  assert.equal(res1.variables.stat_data.时空.林微在场状态, '同处一室')

  const turn1Ops = appliedLog[0] || []
  const addPresenceOp = turn1Ops.find(op => op.op === 'add' && op.path === '/时空/林微在场状态')
  assert.ok(addPresenceOp, 'wireOperations 中应包含 tick 发出的 add /时空/林微在场状态')
  assert.equal(addPresenceOp.value, '同处一室')
  assert.equal(
    turn1Ops.some(op => op.op === 'replace' && op.path === '/时空/林微在场状态'),
    false,
    'tick add 已写入一致值后，Stage 3 derived 不应再发出多余的 replace /时空/林微在场状态',
  )

  // 第 2 轮：路径已存在，林微移动到开放厨房后不再发 add，改由 derived DAG 正常 replace 为「各自独处」
  const res2 = await mod.resumeVariables({
    operationId: 'op-legacy-presence-migrate-2',
    chatId: 'chat-legacy-migrate',
    branchId: 'main',
    basedOnRevision: 2,
    sessionId: 's-legacy-migrate',
    turn: 6,
    messageId: 6,
    swipeId: 0,
    storyText: '林微起身去开放厨房倒了杯温水。',
    currentVariables: res1.variables,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 3 },
        { op: 'replace', path: '/stat_data/时空/林微位置', value: '开放厨房' },
      ],
    },
  })

  assert.equal(res2.receipt.status, 'updated')
  assert.equal(res2.receipt.failures?.length || 0, 0)
  assert.equal(res2.variables.stat_data.时空.林微在场状态, '各自独处')
  const turn2Ops = appliedLog[1] || []
  assert.equal(turn2Ops.some(op => op.op === 'add' && op.path === '/时空/林微在场状态'), false, '迁移完成后后续轮次不再发 add')
  assert.ok(
    turn2Ops.some(op => op.op === 'replace' && op.path === '/时空/林微在场状态' && op.value === '各自独处'),
    '后续轮次位置变化应正常由 derived DAG 通过 replace 更新',
  )
})

test('系统后指令 post_history_instructions 保留选择空间', () => {
  const card = buildMvuCard()
  assert.match(card.data.post_history_instructions, /陈言说什么、去哪里和做什么由玩家决定/)
  assert.match(card.data.post_history_instructions, /按玩家意愿展开场景，留出选择空间，关系变化取决于实际互动。/)
})

test('位置同义词归一化（normalizeSceneLocation / normalizeLocationOperations）：口语简称安全映射，常用地标与列表外真实新地名原样保留', () => {
  // 1) 所有常用地标保持原样，且不包含「外出」
  assert.equal(VALID_SCENE_LOCATIONS.includes('外出'), false)
  for (const loc of VALID_SCENE_LOCATIONS) {
    assert.equal(normalizeSceneLocation(loc), loc)
  }
  assert.equal(normalizeSceneLocation(' 街角咖啡馆 '), '街角咖啡馆')

  // 2) 口语同义词/模糊简称映射
  const aliasCases = [
    ['咖啡屋', '街角咖啡馆'],
    ['咖啡店', '街角咖啡馆'],
    ['街角咖啡', '街角咖啡馆'],
    ['楼下咖啡馆', '街角咖啡馆'],
    ['便利店', '街区商店'],
    ['超市', '街区商店'],
    ['楼下商店', '街区商店'],
    ['游乐场', '晚风游乐场'],
    ['游乐园', '晚风游乐场'],
    ['摩天轮', '晚风游乐场'],
    ['厨房', '开放厨房'],
    ['办公室', '公司'],
    ['工位', '公司'],
    ['卫生间', '洗手间'],
    ['淋浴间', '浴室'],
    ['林微房间', '林微卧室'],
    ['陈言卧室', '我的卧室'],
    ['画架旁', '客厅画架'],
    ['客厅', '客厅沙发'],
  ]
  for (const [input, expected] of aliasCases) {
    assert.equal(normalizeSceneLocation(input), expected, `${input} 应归一化为 ${expected}`)
  }

  // 3) 常用地标之外的真实新地名原样保留（仅去首尾空白），不强行归类为「外出」
  assert.equal(normalizeSceneLocation('市立美术馆'), '市立美术馆')
  assert.equal(normalizeSceneLocation(' 江边 '), '江边')
  assert.equal(normalizeSceneLocation('火锅店'), '火锅店')

  // 4) normalizeLocationOperations 仅转换位置路径，且记录 signals
  const res = normalizeLocationOperations({
    operations: [
      { op: 'replace', path: '/stat_data/时空/主角位置', value: '工位' },
      { op: 'replace', path: '/stat_data/时空/林微位置', value: '咖啡屋' },
      { op: 'replace', path: '/stat_data/记忆与扩展/预留扩展/当前衣着简述', value: '米白针织衫' },
    ],
  })
  assert.equal(res.operations[0].value, '公司')
  assert.equal(res.operations[1].value, '街角咖啡馆')
  assert.equal(res.operations[2].value, '米白针织衫')
  assert.equal(res.signals.length, 2)
})

test('真实 MVU 结算回归：口语位置名归一化生效、自由真实新地名（市立美术馆/江边）顺利落盘并正确推导在场状态', async () => {
  const appliedLog = []
  const engineCtrl = makeEngineController()
  const mod = createMvuSettlementModule({
    model: { async run() { throw new Error('unused') } },
    runtime: makeMockSettlementRuntime(appliedLog, { strictReplace: true }),
  })
  const limits = validateMvuLimits(initialVariables).normalized

  // 1) 主角去「工位」、林微去「咖啡屋」→ 归一化为「公司」与「街角咖啡馆」，零报错 updated
  const base1 = makeBaseline({
    时空: { 累计天数: 5, 星期: '周五', 当前时间: '11:50', 时段: '午后', 主角位置: '开放厨房', 林微位置: '开放厨房', 林微在场状态: '同处一室' },
    关系: { 好感度: 29, 阶段索引: 2, 关系阶段: '渐渐熟络', 阶段好感上限: 55 },
  })
  const res1 = await mod.resumeVariables({
    operationId: 'op-loc-alias-1',
    chatId: 'chat-loc-alias',
    branchId: 'main',
    basedOnRevision: 1,
    sessionId: 's-loc-alias',
    turn: 2,
    messageId: 4,
    swipeId: 0,
    storyText: '午饭后陈言去公司上班，林微背着画袋去街角咖啡屋写生。',
    currentVariables: { stat_data: base1 },
    variableLimits: limits,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 70 },
        { op: 'replace', path: '/stat_data/时空/主角位置', value: '工位' },
        { op: 'replace', path: '/stat_data/时空/林微位置', value: '咖啡屋' },
      ],
    },
  })
  assert.equal(res1.receipt.status, 'updated')
  assert.equal(res1.receipt.failures?.length || 0, 0)
  assert.equal(res1.variables.stat_data.时空.主角位置, '公司')
  assert.equal(res1.variables.stat_data.时空.林微位置, '街角咖啡馆')
  assert.equal(res1.variables.stat_data.时空.林微在场状态, '各自独处')

  // 2) 双方在「咖啡店」/「街角咖啡」同处一室 → 均归一化为「街角咖啡馆」并自动达成硬任务 咖啡馆偶遇或约会
  const res2 = await mod.resumeVariables({
    operationId: 'op-loc-alias-2',
    chatId: 'chat-loc-alias',
    branchId: 'main',
    basedOnRevision: 2,
    sessionId: 's-loc-alias',
    turn: 3,
    messageId: 6,
    swipeId: 0,
    storyText: '下班后陈言顺路拐进咖啡店，在窗边坐到林微对面。',
    currentVariables: res1.variables,
    variableLimits: limits,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 20 },
        { op: 'replace', path: '/stat_data/时空/主角位置', value: '咖啡店' },
        { op: 'replace', path: '/stat_data/时空/林微位置', value: '街角咖啡' },
      ],
    },
  })
  assert.equal(res2.receipt.status, 'updated')
  assert.equal(res2.receipt.failures?.length || 0, 0)
  assert.equal(res2.variables.stat_data.时空.主角位置, '街角咖啡馆')
  assert.equal(res2.variables.stat_data.时空.林微位置, '街角咖啡馆')
  assert.equal(res2.variables.stat_data.时空.林微在场状态, '同处一室')
  assert.equal(res2.variables.stat_data.关系.当前阶段任务.咖啡馆偶遇或约会, true)

  // 3) 前往常用地标之外的真实新地名（如市立美术馆、江边），通过 limits 校验并原样落盘
  const res3 = await mod.resumeVariables({
    operationId: 'op-loc-alias-3',
    chatId: 'chat-loc-alias',
    branchId: 'main',
    basedOnRevision: 3,
    sessionId: 's-loc-alias',
    turn: 4,
    messageId: 8,
    swipeId: 0,
    storyText: '两人打车去市立美术馆看秋季插画展。',
    currentVariables: res2.variables,
    variableLimits: limits,
    mvuControllers: [engineCtrl],
    submission: {
      operations: [
        { op: 'replace', path: '/stat_data/时空/本轮经过分钟', value: 30 },
        { op: 'replace', path: '/stat_data/时空/主角位置', value: '市立美术馆' },
        { op: 'replace', path: '/stat_data/时空/林微位置', value: '市立美术馆' },
      ],
    },
  })
  assert.equal(res3.receipt.status, 'updated')
  assert.equal(res3.receipt.failures?.length || 0, 0)
  assert.equal(res3.variables.stat_data.时空.主角位置, '市立美术馆')
  assert.equal(res3.variables.stat_data.时空.林微位置, '市立美术馆')
  assert.equal(res3.variables.stat_data.时空.林微在场状态, '同处一室')

  // 4) 01_[mvu_update] 提示词规范校验：优先使用常用地标名，新地点直接填写简短真实地名，不再包含「外出」
  const timeRuleEntry = mvuUpdateEntries.find(e => e.comment === '01_[mvu_update] 时空与移动')
  assert.ok(timeRuleEntry)
  assert.match(timeRuleEntry.content, /优先使用常用地标名/)
  assert.match(timeRuleEntry.content, /咖啡馆\/咖啡屋\/写生/)
  assert.match(timeRuleEntry.content, /街角咖啡馆/)
  assert.match(timeRuleEntry.content, /真实地名/)
  assert.equal(timeRuleEntry.content.includes('外出'), false)
})

test('第 4 号玄关开局独立识别，周五傍晚两人在场，保留陌生期', () => {
  const rawText = buildMvuCard().data.alternate_greetings[2]
  const [text, init] = rawText.split('<initvar>')
  const statData = JSON.parse(init.split('</initvar>')[0])
  assert.match(text, /^\[日程测试\] 周五傍晚·玄关的纸箱/)
  for (const input of [{ openingId: 'alternate:2' }, { greetingIndex: 3 }, { swipeId: 3 }, { text }, { rawText }, { statData }]) {
    assert.equal(detectLinweiOpeningPreset(input), 'friday-box')
  }
  const { $meta, ...time } = statData.时空
  assert.deepEqual(time, {
    累计天数: 5, 星期: '周五', 当前时间: '17:50', 本轮经过分钟: 0, 咖啡馆交流: '', 时段: '傍晚',
    主角位置: '玄关', 林微位置: '玄关', 林微在场状态: '同处一室',
  })
  assert.deepEqual(statData.关系, initialVariables.关系)
  assert.equal(statData.关系.阶段索引, 1)
  assert.equal(initialVariables.时空.累计天数, 1)
})

test('第 5、6 个开场沿用原有周五时空和序号，新局只有初始可用余额', () => {
  const card = buildMvuCard().data
  const greetings = card.alternate_greetings
  const init = i => JSON.parse(greetings[i].match(/<initvar>([\s\S]+?)<\/initvar>/)[1])
  assert.match(greetings[2], /^\[日程测试\]/)
  assert.match(greetings[4], /午饭前的厨房/)
  const primary = JSON.parse(card.character_book.entries[0].content)
  for (const stat of [primary, ...greetings.map((_, i) => init(i))]) {
    assert.equal(stat.经济.余额分, 50_000_000)
    assert.equal(stat.经济.交易, undefined)
  }
  assert.equal(detectLinweiOpeningPreset({ text: '[炒币测试] 午饭前的五百块' }), 'friday-schedule')
  for (const [i, original, title, clock] of [[3,2,'[日程测试]','17:50'],[4,1,'[合租日常]','11:35']]) {
    assert.ok(greetings[i].startsWith(title))
    const stat = init(i)
    assert.deepEqual(stat, init(original))
    assert.equal(stat.时空.当前时间, clock)
    const preset = detectLinweiOpeningPreset({ text:greetings[original] })
    for (const choice of [{ text:greetings[i] },{ greetingIndex:i+1 },{ openingId:'alternate:'+i }])
      assert.equal(detectLinweiOpeningPreset(choice), preset)
  }
})
