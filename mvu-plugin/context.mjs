import { heroIdentity, resolveLinweiWorldbookGate, WEEKDAYS } from './controller.mjs'
import {
  economyAction, prepareEconomy, inventoryText, inventoryStoryRules, inventoryArrivalContext,
  gameDateLabel, payrollStoryRules, payrollTurnContext,
} from './economy.mjs'
import { normalizeClockTime, readGameTimeInfo, readTurnHead, readTurnStatData, resolveActiveTurn } from './timeline-store.mjs'

// 每个模型请求只选对应的来源。随文候选与正文共用同一个请求和轮初快照。
// 日程 Agent、微信和结构化操作用各自的宿主输入格式，世界书保留原插入位置及门控。
const storySections = ['payroll', 'inventory', 'schedule', 'phone']
const sections = {
  story: storySections,
  foregroundChoices: [...storySections, 'phoneRecent'],
  backgroundChoices: ['schedule', 'phoneRecent'],
}

function joinSections(channel, sources) {
  return [...new Set(sections[channel].map(key => sources[key]?.trim()).filter(Boolean))].join('\n\n')
}

function storyInventory(stat, turn) {
  const items = inventoryText(stat?.经济)
  if (!items) return ''
  const { day, weekday, clock } = readGameTimeInfo(stat)
  return '【本轮开始物品，只读】' + items +
    '。' + inventoryStoryRules + '订单、商品和余额是私人信息，林微只知道陈言主动告诉她或当面展示的内容。未经陈言主动表示，不替他拆用、消耗或送出。玩家明确消耗或当面转交已持有物品时，正文写清名称、实际数量与是否收下。' +
    inventoryArrivalContext(stat, turn, `${gameDateLabel(day)} ${weekday} ${clock}`)
}

function settlementContext(stat) {
  if (!stat?.时空?.当前时间) return ''
  const { day, weekday, clock } = readGameTimeInfo(stat)
  const cafe = !stat.关系?.当前阶段任务?.咖啡馆偶遇或约会 && Object.hasOwn(stat.时空, '咖啡馆交流')
    ? '若本轮陈言和林微在咖啡馆内确实当面交流，即使途中相遇又离开，必须 set /时空/咖啡馆交流 为正文中能证明交流的连续原文短句（4字以上，不含引号）。仅经过、单方看见、微信、回忆、计划不填。' : ''
  const items = inventoryText(stat.经济)
  const changes = items ? items + '。逐件核对本轮玩家输入和正文。先看陈言已消耗什么，再看林微当面收下什么，同轮可同时发生。玩家明确吃完、喝完且正文呈现结果（如空杯）也算消耗。必须合并为一次 set /物品去向，格式：消耗|商品全名|数量数字|正文证据；收下|商品全名|数量数字|正文证据。证据逐字摘录正文动作或结果，至少2字。仅填发生的项，勿算库存。拒绝、犹豫、借用、计划、历史、远程或未回应不填。' : ''
  return `${changes}${cafe}本轮起点为${gameDateLabel(day)} ${weekday} ${clock}。按正文结束的日期和时刻减去此起点填写本轮经过分钟，每跨一天加1440分钟。尚未发生的将来时间不计入。`
}

export function calendarTaskContext({ system, start, now, previous, input, text }) {
  return {
    system,
    prompt: JSON.stringify({
      本轮开始: `${start.date} ${start.weekday} ${start.clock}`, 本轮结束: `${now.date} ${now.clock}`,
      结束时星期: now.weekday, 关系阶段: now.stage, 上一幕: previous?.slice(-1200), 玩家输入: input, 已完成正文: text,
    }),
  }
}

export function wechatCandidateRequest({ gameId, guidance, count }) {
  return { gameId, guidance, count, transient: true }
}

export function buildLinweiWorldbook({ initialVariables, updates, dynamic, code }) {
  const entries = [...updates, ...dynamic].map(entry => ({
    id: entry.id, keys: [], comment: entry.comment, enabled: entry.enabled ?? true,
    constant: true, insertion_order: entry.insertion_order, content: entry.content, extensions: {},
  }))
  return [
    {
      id: 0, keys: [], comment: '[initvar]同居女友初始变量', enabled: false, constant: false,
      insertion_order: 100, content: JSON.stringify(initialVariables, null, 2), extensions: {},
    },
    ...entries,
    {
      id: 31, keys: [], comment: '陈言的身份与资金', enabled: true, constant: true, insertion_order: 92,
      content: heroIdentity + payrollStoryRules + '工作相关细节随玩家实际提到的内容展开。工资到账、网购金额和余额以程序提供的只读结果为准。',
      extensions: {},
    },
    ...code,
  ]
}

export function registerLinweiContext(ctx, { phone, schedule }) {
  const { tavern } = ctx
  const source = async (name, load) => {
    try { return await load() }
    catch (error) { ctx.logger?.warn?.('林微上下文读取失败（' + name + '）', error) }
  }
  tavern.registerWorldbookGate?.(resolveLinweiWorldbookGate)
  tavern.registerPlayerAction?.({ name: economyAction, prepare: prepareEconomy })
  tavern.turnSection?.({
    name: 'linwei-turn-context', position: 'after',
    async text({ gameId, turn, storyTurn, input, foregroundCandidates }) {
      if (!gameId) return ''
      const head = await readTurnHead(tavern, gameId)
      const activeTurn = resolveActiveTurn({ turn, storyTurn, headTurn: head.turn })
      const baseTurn = Math.max(0, activeTurn - 1)
      const previous = await source('轮初快照', () => tavern.getTurn({ gameId, turn: Math.max(1, baseTurn) }))
      const stat = previous?.variables?.stat_data ?? (baseTurn > 1
        ? await readTurnStatData(tavern, gameId, baseTurn - 1) : null)
      const [agenda, inbox] = await Promise.all([
        source('日程', () => schedule({ gameId, turn: baseTurn, stat })),
        source('手机', () => phone.beginTurn({ gameId, activeTurn, baseTurn, head, stat, input, foregroundCandidates })),
      ])
      return joinSections(foregroundCandidates ? 'foregroundChoices' : 'story', {
        payroll: stat?.时空 ? payrollTurnContext(stat, baseTurn) : '',
        inventory: baseTurn > 0 ? storyInventory(previous?.variables?.stat_data, baseTurn) : '',
        schedule: agenda, phone: inbox?.body, phoneRecent: inbox?.candidate,
      })
    },
  })
  tavern.candidateSection?.({
    name: 'linwei-choice-context', requestOnly: true,
    async text({ gameId, turn, source: origin, settledReply } = {}) {
      if (origin !== 'background' || !settledReply?.textVersion) return ''
      const stat = settledReply.variables?.stat_data
      const time = stat?.时空
      if (!Number.isSafeInteger(time?.累计天数) || time.累计天数 < 1 || !normalizeClockTime(time.当前时间)
        || !WEEKDAYS.includes(time.星期) || typeof time.主角位置 !== 'string' || !time.主角位置.trim()) return ''
      const isCurrent = async () => {
        const head = await readTurnHead(tavern, gameId)
        return head.settled && head.turn === turn && head.textVersion === settledReply.textVersion
      }
      if (!await isCurrent()) return ''
      const [agenda, phoneRecent] = await Promise.all([
        source('日程', () => schedule({ gameId, turn, stat, settled: true, textVersion: settledReply.textVersion })),
        source('微信近况', () => phone.candidateReference({ gameId, turn, stat })),
      ])
      return await isCurrent() ? joinSections('backgroundChoices', { schedule: agenda, phoneRecent }) : ''
    },
  })
  tavern.settlementSection?.({
    name: 'linwei-clock',
    async text({ gameId, turn }) {
      return turn > 1 ? settlementContext(await readTurnStatData(tavern, gameId, turn - 1)) : ''
    },
  })
  if (tavern.turnSection) tavern.settlementSection?.({ name: 'linwei-location', text: phone.settlementEvidence })
}
